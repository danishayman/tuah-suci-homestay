-- Apply before deploying the new checkout. Existing bookings keep their deadlines.
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS hold_source text;
CREATE INDEX IF NOT EXISTS idx_booking_attempts ON public.bookings (created_at);

CREATE OR REPLACE FUNCTION public.limit_booking_holds()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  email_key text := lower(trim(NEW.guest_email));
  phone_key text := regexp_replace(regexp_replace(NEW.guest_phone, '[^0-9]', '', 'g'), '^60', '0');
  active_count int;
  recent_count int;
  network_count int;
BEGIN
  -- One property. Serialize the short count/insert operation across server instances.
  PERFORM pg_advisory_xact_lock(150015);
  SELECT count(*) FILTER (WHERE same_guest AND payment_status = 'pending' AND pending_expires_at > now()),
         count(*) FILTER (WHERE same_guest AND created_at > now() - interval '1 hour'),
         count(*) FILTER (WHERE hold_source = NEW.hold_source AND created_at > now() - interval '1 hour')
    INTO active_count, recent_count, network_count
    FROM (
      SELECT payment_status, pending_expires_at, created_at, hold_source,
             lower(trim(guest_email)) = email_key OR
             regexp_replace(regexp_replace(guest_phone, '[^0-9]', '', 'g'), '^60', '0') = phone_key AS same_guest
      FROM public.bookings
      WHERE created_at > now() - interval '1 hour' OR
            (payment_status = 'pending' AND pending_expires_at > now())
    ) recent;
  IF active_count > 0 THEN
    RAISE EXCEPTION 'Active checkout' USING ERRCODE = 'P1501';
  END IF;
  IF recent_count >= 3 OR network_count >= 10 THEN
    RAISE EXCEPTION 'Checkout limit' USING ERRCODE = 'P1502';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS limit_booking_holds ON public.bookings;
CREATE TRIGGER limit_booking_holds BEFORE INSERT ON public.bookings
FOR EACH ROW WHEN (NEW.payment_status = 'pending')
EXECUTE FUNCTION public.limit_booking_holds();
