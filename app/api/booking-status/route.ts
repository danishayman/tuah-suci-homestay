import { NextResponse } from 'next/server';
import { getSupabase, Booking } from '@/app/lib/supabase';
import { settleBooking, toPublicBooking } from '@/app/lib/bookings';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Returns the real payment state of one booking. The unguessable booking id acts as
// the access token, and only non-sensitive fields are returned.
export async function GET(request: Request) {
    try {
        const id = new URL(request.url).searchParams.get('id');
        if (!id || !UUID_PATTERN.test(id)) {
            return NextResponse.json({ error: 'Invalid booking id' }, { status: 400 });
        }

        const { data, error } = await getSupabase().from('bookings').select('*').eq('id', id).maybeSingle();
        if (error) throw error;
        if (!data) {
            return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
        }

        let booking = data as Booking;
        try {
            // Also covers a callback that has not arrived yet (or cannot, on localhost).
            booking = await settleBooking(booking);
        } catch (settleError) {
            console.error(`Booking ${id}: could not check payment with CHIP`, settleError);
        }

        return NextResponse.json(
            {
                booking: toPublicBooking(booking),
                checkoutUrl: booking.payment_status === 'pending' ? booking.checkout_url : null,
            },
            { headers: { 'Cache-Control': 'no-store' } }
        );
    } catch (error) {
        console.error('Error fetching booking status:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
