-- Tuah Suci Homestay - invoices and receipts
-- Run once in the Supabase SQL Editor on a database that already has the bookings table.
-- (A new database only needs supabase-schema.sql, which already includes this.)
-- Safe to run again: it skips what already exists and issues no number twice.

-- One invoice per stay, numbered when the deposit is paid.
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS invoice_no TEXT UNIQUE;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS invoice_issued_at TIMESTAMPTZ;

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

-- Bookings paid before receipts existed: give them numbers in the order they were paid,
-- so their links work and the records are complete, but mark them emailed so no guest
-- gets an email about an old payment.
DO $$
DECLARE
  v_payment RECORD;
BEGIN
  FOR v_payment IN
    SELECT id, 'deposit' AS kind, deposit_amount AS amount, paid_at, payment_ref AS ref, 0 AS step
    FROM bookings
    WHERE payment_status = 'paid' AND paid_at IS NOT NULL
    UNION ALL
    SELECT id, 'balance', total_amount - deposit_amount, balance_paid_at, balance_chip_purchase_id, 1
    FROM bookings
    WHERE payment_status = 'paid' AND balance_status = 'paid' AND balance_paid_at IS NOT NULL
      AND total_amount > deposit_amount
    ORDER BY paid_at, step
  LOOP
    IF NOT EXISTS (SELECT 1 FROM receipts WHERE booking_id = v_payment.id AND kind = v_payment.kind) THEN
      PERFORM issue_receipt(v_payment.id, v_payment.kind, v_payment.amount, v_payment.paid_at, v_payment.ref);
      UPDATE receipts SET emailed_at = NOW()
      WHERE booking_id = v_payment.id AND kind = v_payment.kind AND emailed_at IS NULL;
    END IF;
  END LOOP;
END;
$$;
