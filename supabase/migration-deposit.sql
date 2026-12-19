-- Tuah Suci Homestay - deposit + balance payments
-- Run once in the Supabase SQL Editor on a database created from the OLD schema.
-- (A new database only needs supabase-schema.sql, which already includes this.)

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS deposit_amount INTEGER;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS balance_status TEXT NOT NULL DEFAULT 'unpaid';
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS balance_chip_purchase_id TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS balance_checkout_url TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS balance_paid_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS balance_reminder_sent_at TIMESTAMPTZ;

-- Bookings made before this change were charged the full price in one payment:
-- treat that payment as the "deposit" and mark nothing left to pay.
UPDATE bookings
SET deposit_amount = total_amount,
    balance_status = 'paid',
    balance_paid_at = paid_at
WHERE deposit_amount IS NULL;

ALTER TABLE bookings ALTER COLUMN deposit_amount SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_bookings_balance_purchase ON bookings (balance_chip_purchase_id);
CREATE INDEX IF NOT EXISTS idx_bookings_check_in ON bookings (check_in) WHERE payment_status = 'paid';
