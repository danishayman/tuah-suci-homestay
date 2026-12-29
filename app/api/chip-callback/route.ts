import { NextResponse } from 'next/server';
import { getSupabase, Booking } from '@/app/lib/supabase';
import { settleBalance, settleBooking } from '@/app/lib/bookings';

// Seconds. Vercel's default can stop the work that follows a payment: receipt, email, calendar and Telegram.
export const maxDuration = 60;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * CHIP calls this (success_callback) when a purchase is paid: either a booking's
 * deposit or its balance.
 *
 * The request body is treated only as a hint that "purchase X changed": we look up
 * the booking we created for that purchase and then ask CHIP's API directly, with
 * our secret key, whether it is really paid. Nothing in the body is trusted, so a
 * forged request cannot mark a booking as paid.
 */
export async function POST(request: Request) {
    try {
        const payload = await request.json().catch(() => null);
        const purchaseId = payload?.id;
        if (typeof purchaseId !== 'string' || !UUID_PATTERN.test(purchaseId)) {
            return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
        }

        const { data, error } = await getSupabase()
            .from('bookings')
            .select('*')
            .or(`chip_purchase_id.eq.${purchaseId},balance_chip_purchase_id.eq.${purchaseId}`)
            .maybeSingle();
        if (error) throw error;
        if (!data) {
            return NextResponse.json({ error: 'Unknown purchase' }, { status: 404 });
        }

        const found = data as Booking;
        const booking =
            found.balance_chip_purchase_id === purchaseId ? await settleBalance(found) : await settleBooking(found);
        console.log(
            `CHIP callback: booking ${booking.id} deposit ${booking.payment_status}, balance ${booking.balance_status}`
        );
        return NextResponse.json({ success: true });
    } catch (error) {
        // A 500 makes CHIP retry the callback later.
        console.error('Error processing CHIP callback:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
