-- Apply before deploying the booking security update. Safe to rerun for existing installations.
ALTER TABLE public.bookings ALTER COLUMN guest_email DROP NOT NULL;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS access_version integer NOT NULL DEFAULT 1 CHECK (access_version > 0);

CREATE TABLE IF NOT EXISTS public.booking_request_limits (
  scope text NOT NULL,
  subject text NOT NULL,
  window_start timestamptz NOT NULL,
  attempts integer NOT NULL,
  PRIMARY KEY (scope, subject, window_start)
);

CREATE INDEX IF NOT EXISTS idx_booking_request_limits_window ON public.booking_request_limits (window_start);
ALTER TABLE public.booking_request_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.booking_request_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.booking_request_limits TO service_role;

CREATE OR REPLACE FUNCTION public.allow_booking_request(p_scope text, p_source text, p_booking_id uuid)
RETURNS boolean LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  v_window timestamptz;
  v_source_limit integer;
  v_global_limit integer;
  v_count integer;
BEGIN
  CASE p_scope
    WHEN 'checkout' THEN
      v_window := date_trunc('hour', now());
      v_source_limit := 10;
      v_global_limit := 120;
    WHEN 'availability' THEN
      v_window := date_bin(interval '10 minutes', now(), '2000-01-01 00:00:00+00'::timestamptz);
      v_source_limit := 90;
      v_global_limit := 1200;
    WHEN 'booking-link' THEN
      v_window := date_trunc('hour', now());
      v_source_limit := 6;
      v_global_limit := 60;
    ELSE
      RAISE EXCEPTION 'Unknown booking request limit';
  END CASE;

  -- Check the global counter before creating a new source row once a window is full.
  IF EXISTS (SELECT 1 FROM public.booking_request_limits
      WHERE scope = p_scope AND subject = 'global' AND window_start = v_window AND attempts >= v_global_limit) THEN
    RETURN false;
  END IF;

  IF p_source IS NOT NULL THEN
    INSERT INTO public.booking_request_limits AS limits VALUES (p_scope, 'ip:' || p_source, v_window, 1)
    ON CONFLICT (scope, subject, window_start) DO UPDATE SET attempts = limits.attempts + 1
      WHERE limits.attempts < v_source_limit
    RETURNING attempts INTO v_count;
    IF NOT FOUND THEN RETURN false; END IF;
  END IF;

  BEGIN
    IF p_scope = 'booking-link' THEN
      -- A missing booking or an absent email cannot receive a recovery message.
      IF NOT EXISTS (SELECT 1 FROM public.bookings WHERE id = p_booking_id AND nullif(trim(guest_email), '') IS NOT NULL) THEN
        RETURN false;
      END IF;
      INSERT INTO public.booking_request_limits AS limits VALUES (p_scope, 'booking:' || p_booking_id, v_window, 1)
      ON CONFLICT (scope, subject, window_start) DO UPDATE SET attempts = limits.attempts + 1
        WHERE limits.attempts < 2
      RETURNING attempts INTO v_count;
      IF NOT FOUND THEN RETURN false; END IF;
    END IF;

    INSERT INTO public.booking_request_limits AS limits VALUES (p_scope, 'global', v_window, 1)
    ON CONFLICT (scope, subject, window_start) DO UPDATE SET attempts = limits.attempts + 1
      WHERE limits.attempts < v_global_limit
    RETURNING attempts INTO v_count;
    -- Another request may have filled the global window. Roll back any booking-specific increment.
    IF NOT FOUND THEN RAISE SQLSTATE 'P1503' USING MESSAGE = 'Shared request limit reached'; END IF;
  EXCEPTION WHEN SQLSTATE 'P1503' THEN
    RETURN false;
  END;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.allow_booking_request(text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.allow_booking_request(text, text, uuid) TO service_role;
