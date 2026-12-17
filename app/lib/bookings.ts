import { getSupabase, Booking, PublicBooking } from './supabase';
import { getPurchase, ChipPurchase } from './chip';
import { createBookingEvent } from './calendar';
import { notifyBookingPaid, notifyRefundNeeded } from './notify';

export const PRICE_PER_NIGHT_CENTS = 35000; // RM350
export const HOLD_MINUTES = 30;
export const MAX_NIGHTS = 30;

const EXCLUSION_VIOLATION = '23P01';

export function toPublicBooking(booking: Booking): PublicBooking {
    return {
        id: booking.id,
        guest_name: booking.guest_name,
        guest_count: booking.guest_count,
        check_in: booking.check_in,
        check_out: booking.check_out,
        total_nights: booking.total_nights,
        total_amount: booking.total_amount,
        payment_status: booking.payment_status,
    };
}

/** Date ranges that are taken: paid bookings and pending ones whose hold is still running. */
export async function findActiveBookings(checkIn: string, checkOut: string) {
    const now = new Date().toISOString();
    const { data, error } = await getSupabase()
        .from('bookings')
        .select('check_in, check_out')
        .or(`payment_status.eq.paid,and(payment_status.eq.pending,pending_expires_at.gt.${now})`)
        .lt('check_in', checkOut)
        .gt('check_out', checkIn);
    if (error) throw error;
    return (data || []).map((row) => ({ checkIn: row.check_in as string, checkOut: row.check_out as string }));
}

/**
 * Settles pending bookings in the range whose hold has lapsed (paid -> confirmed,
 * otherwise -> expired). Needed because the database constraint counts every
 * 'pending' row as occupying its dates, lapsed or not.
 */
export async function releaseStaleHolds(checkIn: string, checkOut: string): Promise<void> {
    const { data, error } = await getSupabase()
        .from('bookings')
        .select('*')
        .eq('payment_status', 'pending')
        .lt('pending_expires_at', new Date().toISOString())
        .lt('check_in', checkOut)
        .gt('check_out', checkIn);
    if (error) throw error;
    for (const booking of (data || []) as Booking[]) {
        await settleBooking(booking);
    }
}

async function reload(id: string, fallback: Booking): Promise<Booking> {
    const { data } = await getSupabase().from('bookings').select('*').eq('id', id).maybeSingle();
    return (data as Booking) || fallback;
}

/**
 * Brings a booking in line with what CHIP says, and returns the current row.
 * This is the ONLY place a booking becomes 'paid'. It asks CHIP directly with our
 * secret key, so it never trusts data sent by a browser or a callback body.
 * Safe to call repeatedly and concurrently: notifications fire once.
 */
export async function settleBooking(booking: Booking): Promise<Booking> {
    if (booking.payment_status !== 'pending' && booking.payment_status !== 'expired') {
        return booking;
    }

    const purchase = booking.chip_purchase_id ? await getPurchase(booking.chip_purchase_id) : null;
    if (purchase?.status === 'paid') {
        return confirmPaid(booking, purchase);
    }

    const holdLapsed =
        !booking.pending_expires_at || new Date(booking.pending_expires_at).getTime() < Date.now();
    if (booking.payment_status === 'pending' && holdLapsed) {
        const { data, error } = await getSupabase()
            .from('bookings')
            .update({ payment_status: 'expired', updated_at: new Date().toISOString() })
            .eq('id', booking.id)
            .eq('payment_status', 'pending')
            .select()
            .maybeSingle();
        if (error) throw error;
        return (data as Booking) || reload(booking.id, booking);
    }

    return booking;
}

async function confirmPaid(booking: Booking, purchase: ChipPurchase): Promise<Booking> {
    const db = getSupabase();
    const paidTotal = purchase.purchase?.total;
    if (typeof paidTotal === 'number' && paidTotal !== booking.total_amount) {
        console.error(`Booking ${booking.id}: CHIP total ${paidTotal} != expected ${booking.total_amount}`);
        return booking;
    }

    const now = new Date().toISOString();
    // Conditional update: only one caller can move the row to 'paid'.
    const { data, error } = await db
        .from('bookings')
        .update({
            payment_status: 'paid',
            paid_at: now,
            payment_ref: purchase.id,
            pending_expires_at: null,
            updated_at: now,
        })
        .eq('id', booking.id)
        .in('payment_status', ['pending', 'expired'])
        .select()
        .maybeSingle();

    if (error) {
        if (error.code !== EXCLUSION_VIOLATION) throw error;
        // Paid after the hold lapsed, and someone else now holds these dates.
        const { data: flagged } = await db
            .from('bookings')
            .update({ payment_status: 'refund_needed', paid_at: now, payment_ref: purchase.id, updated_at: now })
            .eq('id', booking.id)
            .eq('payment_status', 'expired')
            .select()
            .maybeSingle();
        if (flagged) await notifyRefundNeeded(flagged as Booking);
        return (flagged as Booking) || reload(booking.id, booking);
    }

    if (!data) {
        // Another request confirmed it first and is sending the notifications.
        return reload(booking.id, booking);
    }

    let paid = data as Booking;
    let calendarUpdated = false;
    try {
        const eventId = await createBookingEvent(paid);
        await db.from('bookings').update({ calendar_event_id: eventId }).eq('id', paid.id);
        paid = { ...paid, calendar_event_id: eventId };
        calendarUpdated = true;
    } catch (calendarError) {
        console.error(`Booking ${paid.id}: failed to create calendar event`, calendarError);
    }
    await notifyBookingPaid(paid, calendarUpdated);
    return paid;
}
