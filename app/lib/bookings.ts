import { getSupabase, Booking, PublicBooking } from './supabase';
import { createPurchase, getPurchase, ChipPurchase } from './chip';
import { isBlockedInCalendar, removeHoldEvent, createBookingEvent, markBalancePaidInCalendar } from './calendar';
import { notifyBalancePaid, notifyBookingPaid, notifyRefundNeeded } from './notify';
import { issueReceipt, type Receipt } from './receipts';
import { balanceDue, isBalanceWindowOpen, todayInMalaysia } from './pricing';
import { chipCallbackUrl, statusUrl } from './site';

export { PRICE_PER_NIGHT_CENTS, DEPOSIT_CENTS, depositFor, balanceDue } from './pricing';
export { statusUrl, chipCallbackUrl } from './site';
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
        deposit_amount: booking.deposit_amount,
        payment_status: booking.payment_status,
        balance_status: booking.balance_status,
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
        .lte('pending_expires_at', new Date().toISOString())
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

    // Avoid releasing a stay while the bank is processing a payment.
    if (purchase && ['pending_charge', 'pending_execute', 'pending_capture'].includes(purchase.status)) {
        return booking;
    }
    const holdLapsed =
        !booking.pending_expires_at || new Date(booking.pending_expires_at).getTime() <= Date.now();
    if (booking.payment_status === 'pending' && (holdLapsed || purchase?.status === 'cancelled' || purchase?.status === 'expired')) {
        const { data, error } = await getSupabase()
            .from('bookings')
            .update({ payment_status: 'expired', updated_at: new Date().toISOString() })
            .eq('id', booking.id)
            .eq('payment_status', 'pending')
            .select()
            .maybeSingle();
        if (error) throw error;
        if (data) await removeHoldEvent(booking.id);
        return (data as Booking) || reload(booking.id, booking);
    }

    return booking;
}

async function flagConflict(booking: Booking, purchase: ChipPurchase, now: string) {
    const { data, error } = await getSupabase().from('bookings')
        .update({ payment_status: 'refund_needed', paid_at: now, payment_ref: purchase.id, updated_at: now })
        .eq('id', booking.id)
        .in('payment_status', ['pending', 'expired'])
        .select()
        .maybeSingle();
    if (error) throw error;
    if (!data) return reload(booking.id, booking);
    await removeHoldEvent(booking.id);
    await notifyRefundNeeded(data as Booking);
    return data as Booking;
}

async function confirmPaid(booking: Booking, purchase: ChipPurchase): Promise<Booking> {
    const db = getSupabase();
    const paidTotal = purchase.purchase?.total;
    if (typeof paidTotal === 'number' && paidTotal !== booking.deposit_amount) {
        console.error(`Booking ${booking.id}: CHIP deposit total ${paidTotal} != expected ${booking.deposit_amount}`);
        return booking;
    }

    const now = new Date().toISOString();
    // A manual reservation may have been added during checkout.
    if (await isBlockedInCalendar(booking.check_in, booking.check_out)) {
        return flagConflict(booking, purchase, now);
    }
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
        return flagConflict(booking, purchase, now);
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
    await removeHoldEvent(paid.id);
    const issued = await tryIssueReceipt(paid, 'deposit');
    if (issued) paid = issued.booking;
    await notifyBookingPaid(paid, calendarUpdated, issued?.receipt ?? null);
    return paid;
}

/**
 * Issues the receipt for a payment just confirmed. A failure must not undo the payment or
 * stop the notifications, so it returns null and the morning job issues it later.
 */
async function tryIssueReceipt(booking: Booking, kind: 'deposit' | 'balance'): Promise<{ receipt: Receipt; booking: Booking } | null> {
    try {
        return await issueReceipt(booking, kind);
    } catch (receiptError) {
        console.error(`Booking ${booking.id}: failed to issue ${kind} receipt`, receiptError);
        return null;
    }
}

// ---------------------------------------------------------------------------
// Balance: paid online from check-in day until check-out day.
// ---------------------------------------------------------------------------

// CHIP statuses in which a purchase can still be paid.
const PAYABLE_STATUSES = new Set(['created', 'viewed', 'pending_execute', 'pending_charge']);

/**
 * Brings the balance in line with what CHIP says, and returns the current row.
 * The ONLY place a balance becomes 'paid'; like settleBooking it asks CHIP directly.
 */
export async function settleBalance(booking: Booking): Promise<Booking> {
    if (booking.payment_status !== 'paid' || booking.balance_status === 'paid' || !booking.balance_chip_purchase_id) {
        return booking;
    }
    const purchase = await getPurchase(booking.balance_chip_purchase_id);
    if (purchase.status !== 'paid') return booking;

    const paidTotal = purchase.purchase?.total;
    if (typeof paidTotal === 'number' && paidTotal !== balanceDue(booking)) {
        console.error(`Booking ${booking.id}: CHIP balance total ${paidTotal} != expected ${balanceDue(booking)}`);
        return booking;
    }

    const now = new Date().toISOString();
    // Conditional update: only one caller moves the balance to 'paid' and notifies.
    const { data, error } = await getSupabase()
        .from('bookings')
        .update({ balance_status: 'paid', balance_paid_at: now, updated_at: now })
        .eq('id', booking.id)
        .eq('balance_status', 'unpaid')
        .eq('balance_chip_purchase_id', purchase.id)
        .select()
        .maybeSingle();
    if (error) throw error;
    if (!data) return reload(booking.id, booking);

    let paid = data as Booking;
    let calendarUpdated = false;
    if (paid.calendar_event_id) {
        try {
            await markBalancePaidInCalendar(paid);
            calendarUpdated = true;
        } catch (calendarError) {
            console.error(`Booking ${paid.id}: failed to mark balance paid in calendar`, calendarError);
        }
    }
    const issued = await tryIssueReceipt(paid, 'balance');
    if (issued) paid = issued.booking;
    await notifyBalancePaid(paid, calendarUpdated, issued?.receipt ?? null);
    return paid;
}

export type BalancePaymentResult =
    | { ok: true; checkoutUrl: string }
    | { ok: false; reason: 'not_confirmed' | 'already_paid' | 'too_early' | 'too_late' };

/**
 * Returns a CHIP checkout link for the balance, reusing the current one while it can
 * still be paid. Refuses outside check-in day .. check-out day (Malaysia time).
 */
export async function startBalancePayment(booking: Booking): Promise<BalancePaymentResult> {
    if (booking.payment_status !== 'paid') return { ok: false, reason: 'not_confirmed' };

    booking = await settleBalance(booking);
    if (booking.balance_status === 'paid' || balanceDue(booking) <= 0) return { ok: false, reason: 'already_paid' };
    const today = todayInMalaysia();
    if (!isBalanceWindowOpen(booking.check_in, booking.check_out, today)) {
        return { ok: false, reason: today < booking.check_in ? 'too_early' : 'too_late' };
    }

    if (booking.balance_chip_purchase_id && booking.balance_checkout_url) {
        const current = await getPurchase(booking.balance_chip_purchase_id);
        if (PAYABLE_STATUSES.has(current.status)) {
            return { ok: true, checkoutUrl: booking.balance_checkout_url };
        }
    }

    const purchase = await createPurchase({
        reference: `${booking.id}-baki`,
        email: booking.guest_email,
        fullName: booking.guest_name,
        productName: `Tuah Suci Homestay - baki ${booking.total_nights} malam (${booking.check_in} sampai ${booking.check_out})`,
        amountCents: balanceDue(booking),
        // Payable until the end of check-out day, Malaysia time.
        dueAt: new Date(`${booking.check_out}T23:59:59+08:00`),
        returnUrl: `${statusUrl(booking.id)}&baki=1`,
        callbackUrl: chipCallbackUrl(),
    });

    // Compare-and-swap on the previous purchase id, so two clicks at once cannot leave
    // the guest paying a purchase we no longer track.
    let query = getSupabase()
        .from('bookings')
        .update({
            balance_chip_purchase_id: purchase.id,
            balance_checkout_url: purchase.checkout_url,
            updated_at: new Date().toISOString(),
        })
        .eq('id', booking.id)
        .eq('balance_status', 'unpaid');
    query = booking.balance_chip_purchase_id
        ? query.eq('balance_chip_purchase_id', booking.balance_chip_purchase_id)
        : query.is('balance_chip_purchase_id', null);
    const { data, error } = await query.select().maybeSingle();
    if (error) throw error;

    if (!data) {
        // Another request replaced the purchase first: send the guest to that one.
        const latest = await reload(booking.id, booking);
        if (latest.balance_status === 'paid') return { ok: false, reason: 'already_paid' };
        if (latest.balance_checkout_url) return { ok: true, checkoutUrl: latest.balance_checkout_url };
        throw new Error(`Booking ${booking.id}: balance purchase lost a race and none is stored`);
    }
    return { ok: true, checkoutUrl: purchase.checkout_url };
}
