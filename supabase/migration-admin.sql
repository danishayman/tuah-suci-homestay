-- Admin page: WhatsApp bookings, cash and transfer payments, editable prices, login and activity log.
-- Run once in the Supabase SQL Editor BEFORE deploying the admin page. Safe to run again.
-- Existing bookings, payments and receipts are not changed.
BEGIN;

-- Where the booking came from, and how each payment was made.
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'website'
  CHECK (source IN ('website', 'whatsapp'));
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS deposit_method text NOT NULL DEFAULT 'chip'
  CHECK (deposit_method IN ('chip', 'cash', 'transfer'));
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS balance_method text NOT NULL DEFAULT 'chip'
  CHECK (balance_method IN ('chip', 'cash', 'transfer'));
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS admin_note text;
-- A WhatsApp guest may not have given an IC number yet. The website still requires it.
ALTER TABLE public.bookings ALTER COLUMN guest_ic DROP NOT NULL;

-- Prices, in cents per night. One row holds the normal rate.
CREATE TABLE IF NOT EXISTS public.price_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  nightly_rate integer NOT NULL CHECK (nightly_rate BETWEEN 100 AND 10000000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.price_settings (id, nightly_rate) VALUES (1, 35000) ON CONFLICT (id) DO NOTHING;

-- Raya, school holidays and so on. Both dates are nights charged at this rate.
CREATE TABLE IF NOT EXISTS public.special_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL CHECK (length(label) BETWEEN 1 AND 60),
  first_night date NOT NULL,
  last_night date NOT NULL CHECK (last_night >= first_night),
  nightly_rate integer NOT NULL CHECK (nightly_rate BETWEEN 100 AND 10000000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT no_overlapping_special_rates
    EXCLUDE USING gist (daterange(first_night, last_night, '[]') WITH &&)
);

-- One-time login codes. Only a keyed hash of each code is stored.
CREATE TABLE IF NOT EXISTS public.admin_login_codes (
  id uuid PRIMARY KEY,
  email text NOT NULL,
  code_hash text NOT NULL,
  source text,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_admin_login_codes_created ON public.admin_login_codes (created_at);

CREATE TABLE IF NOT EXISTS public.admin_sessions (
  token_hash text PRIMARY KEY,
  email text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_activity (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL,
  summary text NOT NULL,
  booking_id uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Counts an attempt and checks the code in one statement, so parallel guesses cannot
-- exceed five. Returns the email when the code is right.
CREATE OR REPLACE FUNCTION public.use_admin_login_code(p_id uuid, p_code_hash text)
RETURNS text LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  v_row public.admin_login_codes;
BEGIN
  UPDATE public.admin_login_codes SET attempts = attempts + 1
  WHERE id = p_id AND used_at IS NULL AND attempts < 5 AND expires_at > now()
  RETURNING * INTO v_row;
  IF NOT FOUND OR v_row.code_hash <> p_code_hash THEN
    RETURN NULL;
  END IF;
  UPDATE public.admin_login_codes SET used_at = now() WHERE id = p_id;
  RETURN v_row.email;
END;
$$;

-- Same rule as bookings: RLS on with no policies, so only the server can read or write these.
ALTER TABLE public.price_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.special_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_login_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.price_settings, public.special_rates, public.admin_login_codes,
  public.admin_sessions, public.admin_activity FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.price_settings, public.special_rates,
  public.admin_login_codes, public.admin_sessions, public.admin_activity TO service_role;
REVOKE ALL ON FUNCTION public.use_admin_login_code(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.use_admin_login_code(uuid, text) TO service_role;

COMMIT;
