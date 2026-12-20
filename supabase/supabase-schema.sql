-- Tuah Suci Homestay - Booking System Schema
-- Run this in Supabase SQL Editor (https://supabase.com/dashboard)

-- Enable extension for range-based exclusion constraints
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE bookings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  guest_name TEXT NOT NULL,
  guest_phone TEXT NOT NULL,
  guest_email TEXT NOT NULL,
  guest_ic TEXT NOT NULL,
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
