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
  total_amount INTEGER NOT NULL,              -- stored in cents (RM350 = 35000)
  -- pending | paid | expired | refund_needed
  payment_status TEXT DEFAULT 'pending',
  chip_purchase_id TEXT,                      -- CHIP purchase UUID
  checkout_url TEXT,                          -- CHIP payment page, for retrying a pending payment
  payment_ref TEXT,
  pending_expires_at TIMESTAMPTZ,             -- end of the payment hold for pending bookings
  paid_at TIMESTAMPTZ,
  calendar_event_id TEXT,                     -- Google Calendar event created on payment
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

-- Row Level Security is on with NO policies: the table holds guest IC numbers,
-- phones and emails, so the public (anon) key must not be able to read or write it.
-- The Next.js API routes use the service-role key, which bypasses RLS.
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
