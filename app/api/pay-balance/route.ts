import { NextResponse } from 'next/server';
import { ONLINE_BOOKING_PAUSED } from '@/app/lib/booking-mode';
import { isOnlineBookingOn } from '@/app/lib/site-settings';
import { getSupabase, Booking } from '@/app/lib/supabase';
import { startBalancePayment } from '@/app/lib/bookings';
import { authorizedBookingAccess, issueBookingSession, setBookingSession } from '@/app/lib/booking-access';

// Seconds. Vercel's default can stop the work that follows a payment: receipt, email, calendar and Telegram.
export const maxDuration = 60;

const REFUSALS = {
    not_confirmed: { status: 409, error: 'Tempahan belum sah lagi.' },
    already_paid: { status: 409, error: 'Baki dah dibayar.' },
    too_late: { status: 403, error: 'Dah tak boleh bayar baki online. WhatsApp kami untuk bantuan.' },
    processing: { status: 409, error: 'Bayaran baki sedang disemak. Semak status dulu sebelum cuba lagi.' },
} as const;

// Starts or resumes the online balance payment with an authenticated guest link.
export async function POST(request: Request) {
    if (!(await isOnlineBookingOn())) {
        return NextResponse.json({ error: ONLINE_BOOKING_PAUSED }, { status: 503 });
    }

    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        return NextResponse.json(null, { status: 415 });
    }
    try {
        const body = await request.json().catch(() => null);
        const access = await authorizedBookingAccess(body?.id);
        if (!access) {
            return NextResponse.json({ error: 'Buka semula tempahan dalam pelayar asal atau hubungi kami.' }, { status: 401 });
        }

        const { id, access_version: version } = access;
        const { data, error } = await getSupabase().from('bookings').select('*')
            .eq('id', id).eq('access_version', version).maybeSingle();
        if (error) throw error;
        if (!data) return NextResponse.json({ error: 'Tempahan tak dijumpai.' }, { status: 404 });

        const booking = data as Booking;
        const result = await startBalancePayment(booking);
        if (!result.ok) {
            const refusal = REFUSALS[result.reason];
            return NextResponse.json({ error: refusal.error }, { status: refusal.status });
        }
        const response = NextResponse.json({ paymentUrl: result.checkoutUrl });
        setBookingSession(response, request, id, issueBookingSession(id, version, booking.check_out));
        return response;
    } catch (error) {
        console.error('Error starting balance payment:', error);
        return NextResponse.json({ error: 'Tak dapat mulakan bayaran baki. Cuba lagi ya.' }, { status: 500 });
    }
}
