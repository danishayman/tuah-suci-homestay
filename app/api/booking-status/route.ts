import { cookies } from 'next/headers';
import { HOLD_COOKIE } from '@/app/lib/hold';
import { NextResponse } from 'next/server';
import { getSupabase, Booking } from '@/app/lib/supabase';
import { settleBalance, settleBooking, toPublicBooking } from '@/app/lib/bookings';
import { isBalanceWindowOpen } from '@/app/lib/pricing';
import { getReceipts } from '@/app/lib/receipts';
import { authorizedBookingAccess } from '@/app/lib/booking-access';
import { ONLINE_BOOKING_PAUSED } from '@/app/lib/booking-mode';
import { isOnlineBookingOn } from '@/app/lib/site-settings';

// Seconds. Vercel's default can stop the work that follows a payment: receipt, email, calendar and Telegram.
export const maxDuration = 60;

// Returns the payment state only after checking the guest link or checkout cookie.
export async function GET(request: Request) {
    try {
        const params = new URL(request.url).searchParams;
        const current = params.has('current');
        const onlineBooking = await isOnlineBookingOn();
        if (current && !onlineBooking) {
            return NextResponse.json(null, { headers: { 'Cache-Control': 'no-store' } });
        }
        const reference = current ? (await cookies()).get(HOLD_COOKIE)?.value : params.get('id');
        const access = await authorizedBookingAccess(reference);
        if (current && !access) return NextResponse.json(null, { headers: { 'Cache-Control': 'no-store' } });
        if (!access) {
            return NextResponse.json({ error: 'Booking access required' }, { status: 401 });
        }

        const { id, access_version: version } = access;
        const { data, error } = await getSupabase().from('bookings').select('*')
            .eq('id', id).eq('access_version', version).maybeSingle();
        if (error) throw error;
        if (!data) {
            return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
        }

        let booking = data as Booking;
        try {
            // Also covers a callback that has not arrived yet (or cannot, on localhost).
            booking = await settleBooking(booking);
            booking = await settleBalance(booking);
        } catch (settleError) {
            console.error(`Booking ${id}: could not check payment with CHIP`, settleError);
        }

        const serverNow = Date.now();
        const expires = booking.pending_expires_at;
        const hold = onlineBooking && booking.payment_status === 'pending' && expires && Date.parse(expires) > serverNow && booking.checkout_url
            ? { id, expires, serverNow, url: booking.checkout_url, start: booking.check_in, end: booking.check_out }
            : null;
        if (current) return NextResponse.json(hold, { headers: { 'Cache-Control': 'no-store' } });

        // Invoice and receipt numbers, for links to their printable pages and PDFs.
        let documents: { type: 'invoice' | 'receipt'; number: string; kind?: string }[] = [];
        if (booking.invoice_no) {
            try {
                const receipts = await getReceipts(booking.id);
                documents = [
                    { type: 'invoice', number: booking.invoice_no },
                    ...receipts.map((r) => ({ type: 'receipt' as const, number: r.receipt_no, kind: r.kind })),
                ];
            } catch (receiptsError) {
                console.error(`Booking ${id}: could not load receipts`, receiptsError);
            }
        }

        return NextResponse.json(
            {
                booking: toPublicBooking(booking),
                documents,
                hold,
                checkoutUrl: hold?.url ?? null,
                balanceOpen:
                    onlineBooking &&
                    booking.payment_status === 'paid' &&
                    booking.balance_status === 'unpaid' &&
                    isBalanceWindowOpen(booking.check_out),
            },
            { headers: { 'Cache-Control': 'no-store' } }
        );
    } catch (error) {
        console.error('Error fetching booking status:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

// Same private booking link as the status page. Never release a payable purchase locally.
export async function POST(request: Request) {
    if (!(await isOnlineBookingOn())) {
        return NextResponse.json({ error: ONLINE_BOOKING_PAUSED }, { status: 503 });
    }

    if (!request.headers.get('content-type')?.startsWith('application/json')) {
        return NextResponse.json(null, { status: 415 });
    }
    try {
        const body = await request.json().catch(() => null);
        if (body?.action !== 'cancel') {
            return NextResponse.json(null, { status: 400 });
        }
        const access = await authorizedBookingAccess(body.id);
        if (!access) return NextResponse.json(null, { status: 401 });
        const { id, access_version: version } = access;
        const { data, error } = await getSupabase().from('bookings').select('*')
            .eq('id', id).eq('access_version', version).maybeSingle();
        if (error) throw error;
        if (!data) return NextResponse.json(null, { status: 404 });
        const result = await settleBooking(data as Booking, true);
        if (result.payment_status !== 'expired') return NextResponse.json(null, { status: 409 });
        const response = NextResponse.json({ cancelled: true });
        if ((await cookies()).get(HOLD_COOKIE)?.value === id) {
            response.cookies.set(HOLD_COOKIE, '', { path: '/api', maxAge: 0 });
        }
        return response;
    } catch {
        return NextResponse.json(null, { status: 503 });
    }
}
