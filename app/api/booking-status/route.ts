import { cookies } from 'next/headers';
import { HOLD_COOKIE } from '@/app/lib/hold';
import { cancelPurchase, getPurchase } from '@/app/lib/chip';
import { NextResponse } from 'next/server';
import { getSupabase, Booking } from '@/app/lib/supabase';
import { settleBalance, settleBooking, toPublicBooking } from '@/app/lib/bookings';
import { isBalanceWindowOpen } from '@/app/lib/pricing';
import { getReceipts } from '@/app/lib/receipts';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Returns the real payment state of one booking. The unguessable booking id acts as
// the access token, and only non-sensitive fields are returned.
export async function GET(request: Request) {
    try {
        const params = new URL(request.url).searchParams;
        const current = params.has('current');
        const id = current ? (await cookies()).get(HOLD_COOKIE)?.value : params.get('id');
        if (current && !id) return NextResponse.json(null, { headers: { 'Cache-Control': 'no-store' } });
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
            booking = await settleBalance(booking);
        } catch (settleError) {
            console.error(`Booking ${id}: could not check payment with CHIP`, settleError);
        }

        const serverNow = Date.now();
        const expires = booking.pending_expires_at;
        const hold = booking.payment_status === 'pending' && expires && Date.parse(expires) > serverNow && booking.checkout_url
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
                    booking.payment_status === 'paid' &&
                    booking.balance_status === 'unpaid' &&
                    isBalanceWindowOpen(booking.check_in, booking.check_out),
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
    if (!request.headers.get('content-type')?.startsWith('application/json')) {
        return NextResponse.json(null, { status: 415 });
    }
    try {
        const { id, action } = await request.json();
        if (action !== 'cancel' || typeof id !== 'string' || !UUID_PATTERN.test(id)) {
            return NextResponse.json(null, { status: 400 });
        }
        const { data, error } = await getSupabase().from('bookings').select('*').eq('id', id).maybeSingle();
        if (error) throw error;
        if (!data) return NextResponse.json(null, { status: 404 });
        const booking = data as Booking;
        if (booking.payment_status === 'pending' && booking.chip_purchase_id) {
            const current = await getPurchase(booking.chip_purchase_id);
            if (['created', 'viewed', 'error'].includes(current.status)) {
                const purchase = await cancelPurchase(booking.chip_purchase_id);
                if (purchase.status !== 'cancelled') return NextResponse.json(null, { status: 409 });
            }
        }
        const result = await settleBooking(booking);
        if (result.payment_status !== 'expired') return NextResponse.json(null, { status: 409 });
        const response = NextResponse.json({ cancelled: true });
        if ((await cookies()).get(HOLD_COOKIE)?.value === id) response.cookies.delete({ name: HOLD_COOKIE, path: '/api' });
        return response;
    } catch {
        return NextResponse.json(null, { status: 503 });
    }
}
