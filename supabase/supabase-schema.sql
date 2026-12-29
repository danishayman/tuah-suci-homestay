-- Tuah Suci Homestay - Booking System Schema
-- Run this in Supabase SQL Editor (https://supabase.com/dashboard)

-- Enable extension for range-based exclusion constraints
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE bookings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  guest_name TEXT NOT NULL,
  guest_phone TEXT NOT NULL,
  guest_email TEXT,
  guest_ic TEXT NOT NULL,
  access_version INTEGER NOT NULL DEFAULT 1 CHECK (access_version > 0),
  guest_count INTEGER NOT NULL,
  is_test BOOLEAN NOT NULL DEFAULT FALSE,     -- exclude test stays and their payments from the booking report
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  total_nights INTEGER NOT NULL,
  total_amount INTEGER NOT NULL,              -- full price in cents (RM350 = 35000)
  deposit_amount INTEGER NOT NULL,            -- paid online at booking, in cents; part of total_amount
  -- Deposit and date hold: pending | paid | expired | cancelled | refund_needed
  -- 'paid' means the deposit is paid and the dates are secured.
  payment_status TEXT DEFAULT 'pending',
  chip_purchase_id TEXT,                      -- CHIP purchase UUID
  checkout_url TEXT,                          -- CHIP payment page, for retrying a pending payment
  payment_ref TEXT,
  pending_expires_at TIMESTAMPTZ,             -- end of the payment hold for pending bookings
  paid_at TIMESTAMPTZ,
  calendar_event_id TEXT,                     -- Google Calendar event created on payment
  -- Balance (total_amount - deposit_amount), payable after the deposit: unpaid | paid
  balance_status TEXT NOT NULL DEFAULT 'unpaid',
  balance_chip_purchase_id TEXT,              -- CHIP purchase for the balance
  balance_checkout_url TEXT,
  balance_paid_at TIMESTAMPTZ,
  balance_reminder_sent_at TIMESTAMPTZ,       -- check-in morning email sent to the guest
  invoice_no TEXT UNIQUE,                     -- INV-2026-0001, numbered when the deposit is paid
  invoice_issued_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- Prevent overlapping date ranges for active bookings
  -- Uses half-open range [check_in, check_out) so checkout day is available
  CONSTRAINT no_overlapping_bookings
    EXCLUDE USING GIST (
      daterange(check_in, check_out, '[)') WITH &&
    )
    WHERE (payment_status IN ('pending', 'paid'))
);

-- Index for fast date overlap queries
CREATE INDEX idx_bookings_dates ON bookings (check_in, check_out);
CREATE INDEX idx_bookings_status ON bookings (payment_status);
CREATE INDEX idx_bookings_chip_purchase ON bookings (chip_purchase_id);
CREATE INDEX idx_bookings_balance_purchase ON bookings (balance_chip_purchase_id);
CREATE INDEX idx_bookings_check_in ON bookings (check_in) WHERE payment_status = 'paid';

-- Row Level Security is on with NO policies: the table holds guest IC numbers,
-- phones and emails, so the public (anon) key must not be able to read or write it.
-- The Next.js API routes use the service-role key, which bypasses RLS.
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- Invoices and receipts (same as migration-receipts.sql, without its backfill)
-- ---------------------------------------------------------------------------

-- Last number used per prefix and year: INV-2026-0001, RCP-2026-0001, ...
CREATE TABLE IF NOT EXISTS document_counters (
  prefix TEXT NOT NULL,
  year INTEGER NOT NULL,
  last_value INTEGER NOT NULL,
  PRIMARY KEY (prefix, year)
);

-- One receipt per payment received: the deposit, then the balance.
CREATE TABLE IF NOT EXISTS receipts (
  receipt_no TEXT PRIMARY KEY,
  -- RESTRICT: a booking that has a receipt is a financial record and is never deleted.
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  kind TEXT NOT NULL CHECK (kind IN ('deposit', 'balance')),
  amount INTEGER NOT NULL CHECK (amount > 0),  -- cents
  paid_at TIMESTAMPTZ NOT NULL,
  payment_ref TEXT,                             -- CHIP purchase id
  emailed_at TIMESTAMPTZ,                       -- guest email with the PDFs sent
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (booking_id, kind)
);

CREATE INDEX IF NOT EXISTS idx_receipts_unsent ON receipts (paid_at) WHERE emailed_at IS NULL;

-- Same rule as bookings: RLS on with no policies, so only the server (service role) reads them.
ALTER TABLE document_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE receipts ENABLE ROW LEVEL SECURITY;

-- Takes the next number for a prefix and year. The upsert locks the counter row, so two
-- callers at once get different numbers.
CREATE OR REPLACE FUNCTION next_document_number(p_prefix TEXT, p_year INTEGER)
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_value INTEGER;
BEGIN
  INSERT INTO document_counters (prefix, year, last_value)
  VALUES (p_prefix, p_year, 1)
  ON CONFLICT (prefix, year) DO UPDATE SET last_value = document_counters.last_value + 1
  RETURNING last_value INTO v_value;
  -- At least 4 digits, more after 9999 (lpad alone would cut 10000 down to 1000).
  RETURN p_prefix || '-' || p_year || '-' || lpad(v_value::TEXT, greatest(4, length(v_value::TEXT)), '0');
END;
$$;

-- Issues the receipt for one payment, and the booking's invoice number if it has none.
-- Called again for the same payment, it returns the receipt already issued. Runs as one
-- transaction, so a number is only taken when the receipt is saved: no gaps, no duplicates.
CREATE OR REPLACE FUNCTION issue_receipt(
  p_booking_id UUID,
  p_kind TEXT,
  p_amount INTEGER,
  p_paid_at TIMESTAMPTZ,
  p_payment_ref TEXT
)
RETURNS receipts
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_receipt receipts;
  -- Numbers follow the year in Malaysia, where the payment was made.
  v_year INTEGER := EXTRACT(YEAR FROM (p_paid_at AT TIME ZONE 'Asia/Kuala_Lumpur'))::INTEGER;
BEGIN
  -- Lock the booking so calls for the same booking run one after another.
  PERFORM 1 FROM bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking % not found', p_booking_id;
  END IF;

  UPDATE bookings
  SET invoice_no = next_document_number('INV', v_year), invoice_issued_at = p_paid_at
  WHERE id = p_booking_id AND invoice_no IS NULL;

  SELECT * INTO v_receipt FROM receipts WHERE booking_id = p_booking_id AND kind = p_kind;
  IF FOUND THEN
    RETURN v_receipt;
  END IF;

  INSERT INTO receipts (receipt_no, booking_id, kind, amount, paid_at, payment_ref)
  VALUES (next_document_number('RCP', v_year), p_booking_id, p_kind, p_amount, p_paid_at, p_payment_ref)
  RETURNING * INTO v_receipt;
  RETURN v_receipt;
END;
$$;

-- Only the server may call these. Without this, anyone with the public key could call them.
REVOKE ALL ON FUNCTION next_document_number(TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION issue_receipt(UUID, TEXT, INTEGER, TIMESTAMPTZ, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION next_document_number(TEXT, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION issue_receipt(UUID, TEXT, INTEGER, TIMESTAMPTZ, TEXT) TO service_role;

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
  network_nights int;
BEGIN
  -- One property. Serialize the short count/insert operation across server instances.
  PERFORM pg_advisory_xact_lock(150015);
  SELECT count(*) FILTER (WHERE same_guest AND payment_status = 'pending' AND pending_expires_at > now()),
         count(*) FILTER (WHERE same_guest AND created_at > now() - interval '1 hour'),
         count(*) FILTER (WHERE hold_source = NEW.hold_source AND created_at > now() - interval '1 hour'),
         sum(check_out - check_in) FILTER (WHERE hold_source = NEW.hold_source AND payment_status = 'pending' AND pending_expires_at > now())
    INTO active_count, recent_count, network_count, network_nights
    FROM (
      SELECT payment_status, pending_expires_at, created_at, hold_source, check_in, check_out,
             lower(trim(guest_email)) = email_key OR
             regexp_replace(regexp_replace(guest_phone, '[^0-9]', '', 'g'), '^60', '0') = phone_key AS same_guest
      FROM public.bookings
      WHERE created_at > now() - interval '1 hour' OR
            (payment_status = 'pending' AND pending_expires_at > now())
    ) recent;
  IF active_count > 0 THEN
    RAISE EXCEPTION 'Active checkout' USING ERRCODE = 'P1501';
  END IF;
  -- One internet connection can keep at most 30 unpaid nights closed at once, the longest stay
  -- allowed. Guests on the same mobile network can share a connection, so short stays still fit together.
  IF recent_count >= 3 OR network_count >= 6 OR network_nights + (NEW.check_out - NEW.check_in) > 30 THEN
    RAISE EXCEPTION 'Checkout limit' USING ERRCODE = 'P1502';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS limit_booking_holds ON public.bookings;
CREATE TRIGGER limit_booking_holds BEFORE INSERT ON public.bookings
FOR EACH ROW WHEN (NEW.payment_status = 'pending')
EXECUTE FUNCTION public.limit_booking_holds();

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

-- ---------------------------------------------------------------------------
-- Admin page (same as migration-admin.sql)
-- ---------------------------------------------------------------------------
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

-- The admin switch between online booking and WhatsApp only.
-- One row. Online booking starts off.
CREATE TABLE IF NOT EXISTS public.site_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  online_booking boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.site_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- Only the server can read or change it.
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_settings TO service_role;
