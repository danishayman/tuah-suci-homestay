import { createClient, SupabaseClient } from '@supabase/supabase-js';

// SERVER ONLY. Uses the service-role key, which bypasses Row Level Security.
// Never import this file from a "use client" component.
let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
    if (!client) {
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (!url || !key) {
            throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
        }
        client = createClient(url, key, { auth: { persistSession: false } });
    }
    return client;
}

// Deposit and date hold. 'paid' = deposit paid, dates secured.
export type PaymentStatus = 'pending' | 'paid' | 'expired' | 'cancelled' | 'refund_needed';
export type BalanceStatus = 'unpaid' | 'paid';

// Booking type matching the Supabase schema
export type Booking = {
    id: string;
    access_version: number;
    guest_name: string;
    guest_phone: string;
    guest_email: string | null;
    guest_ic: string;
    guest_count: number;
    check_in: string;
    check_out: string;
    total_nights: number;
    total_amount: number;
    deposit_amount: number;
    payment_status: PaymentStatus;
    chip_purchase_id: string | null;
    checkout_url: string | null;
    payment_ref: string | null;
    pending_expires_at: string | null;
    paid_at: string | null;
    calendar_event_id: string | null;
    balance_status: BalanceStatus;
    balance_chip_purchase_id: string | null;
    balance_checkout_url: string | null;
    balance_paid_at: string | null;
    balance_reminder_sent_at: string | null;
    invoice_no: string | null;
    invoice_issued_at: string | null;
    created_at: string;
    updated_at: string;
};

// The only booking fields that are safe to send to the browser.
export type PublicBooking = Pick<
    Booking,
    | 'id'
    | 'guest_name'
    | 'guest_email'
    | 'guest_count'
    | 'check_in'
    | 'check_out'
    | 'total_nights'
    | 'total_amount'
    | 'deposit_amount'
    | 'payment_status'
    | 'balance_status'
>;
