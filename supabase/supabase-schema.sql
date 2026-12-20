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
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  total_nights INTEGER NOT NULL,
  total_amount INTEGER NOT NULL,              -- full price in cents (RM350 = 35000)
  deposit_amount INTEGER NOT NULL,            -- paid online at booking, in cents; part of total_amount
  -- Deposit and date hold: pending | paid | expired | refund_needed
  -- 'paid' means the deposit is paid and the dates are secured.
  payment_status TEXT DEFAULT 'pending',
  chip_purchase_id TEXT,                      -- CHIP purchase UUID
  checkout_url TEXT,                          -- CHIP payment page, for retrying a pending payment
  payment_ref TEXT,
  pending_expires_at TIMESTAMPTZ,             -- end of the payment hold for pending bookings
  paid_at TIMESTAMPTZ,
  calendar_event_id TEXT,                     -- Google Calendar event created on payment
  -- Balance (total_amount - deposit_amount), paid online from check-in day: unpaid | paid
  balance_status TEXT NOT NULL DEFAULT 'unpaid',
  balance_chip_purchase_id TEXT,              -- CHIP purchase for the balance
  balance_checkout_url TEXT,
  balance_paid_at TIMESTAMPTZ,
  balance_reminder_sent_at TIMESTAMPTZ,       -- check-in morning email sent to the guest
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
