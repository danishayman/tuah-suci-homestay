// Changes made to bookings from the admin page. SERVER ONLY. The actions in app/admin/actions.ts
// check the login before calling anything here.
import { getSupabase, type Booking, type PaymentMethod } from '../supabase';
import { canCancelPurchase, cancelPurchase, getPurchase, isClosedUnpaidPurchase } from '../chip';
import { findActiveBookings, releaseStaleHolds, settleBalance, settleBooking, tryIssueReceipt } from '../bookings';
import { createAdminBlock, createBookingEvent, deleteCalendarEntry, listCalendarEntries, updateBookingEvent } from '../calendar';
import { sendReceiptEmail } from '../receipt-email';
import { sendTelegramPaymentDocuments } from '../notify';
import { balanceDue } from '../pricing';
import { formatDate } from '../dateFormat';

/** A problem to show to the admin as it is written. */
export class AdminError extends Error {}

const EXCLUSION_VIOLATION = '23P01';
const TAKEN = 'Another booking already has some of these nights.';
const CALENDAR_WARNING = ' Google Calendar could not be updated, so please change it there by hand.';

export type ManualMethod = Exclude<PaymentMethod, 'chip'>;
export const METHOD_TEXT: Record<PaymentMethod, string> = { chip: 'online', cash: 'cash', transfer: 'bank transfer' };

const rm = (cents: number) => `RM${(cents / 100).toFixed(2)}`;
const nightsBetween = (checkIn: string, checkOut: string) => Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000);
const range = (checkIn: string, checkOut: string) => `${formatDate(checkIn)} to ${formatDate(checkOut)}`;

async function getBooking(id: string): Promise<Booking> {
    const { data, error } = await getSupabase().from('bookings').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) throw new AdminError('This booking no longer exists.');
    return data as Booking;
}

async function logActivity(email: string, summary: string, bookingId: string | null = null) {
    const { error } = await getSupabase().from('admin_activity').insert({ email, summary, booking_id: bookingId });
    if (error) console.error('Could not record admin activity', error);
}

/** Fails if Google Calendar has another entry on these nights. */
async function requireFreeCalendar(checkIn: string, checkOut: string, ignore: (string | null | undefined)[] = []) {
    let entries;
    try {
        entries = await listCalendarEntries(checkIn, checkOut);
    } catch (error) {
        console.error('Admin: could not check Google Calendar', error);
        throw new AdminError('Google Calendar could not be checked, so nothing was changed. Try again in a moment.');
    }
    const clash = entries.find((entry) => !ignore.includes(entry.id));
    if (clash) {
        throw new AdminError(`These nights are already closed in the calendar: "${clash.title}", ${range(clash.checkIn, clash.checkOut)}.`);
    }
}

/** Issues the receipt and sends it out. The payment is already saved, so a failure is only a warning. */
async function sendReceipt(booking: Booking, kind: 'deposit' | 'balance'): Promise<string> {
    const issued = await tryIssueReceipt(booking, kind);
    if (!issued) return ' The receipt could not be issued yet. The morning job will try again.';
    let emailed = false;
    try {
        emailed = await sendReceiptEmail(issued.booking, issued.receipt);
    } catch (error) {
        console.error(`Receipt ${issued.receipt.receipt_no}: email failed`, error);
    }
    await sendTelegramPaymentDocuments(issued.booking, issued.receipt);
    return ` Receipt ${issued.receipt.receipt_no} issued${emailed ? ' and emailed to the guest' : ''}.`;
}

export type NewBooking = {
    guestName: string;
    guestPhone: string;
    guestEmail: string | null;
    guestIc: string | null;
    guestCount: number;
    checkIn: string;
    checkOut: string;
    totalCents: number;
    paidCents: number;
    method: ManualMethod;
    note: string | null;
    /** A calendar entry made by hand for this same guest, to be replaced by the booking. */
    replaceEventId: string | null;
};

export async function addBooking(admin: string, input: NewBooking): Promise<{ id: string; warning: string }> {
    await releaseStaleHolds(input.checkIn, input.checkOut);
    await requireFreeCalendar(input.checkIn, input.checkOut, [input.replaceEventId]);

    const now = new Date().toISOString();
    const db = getSupabase();
    const { data, error } = await db.from('bookings').insert({
        source: 'whatsapp',
        guest_name: input.guestName,
        guest_phone: input.guestPhone,
        guest_email: input.guestEmail,
        guest_ic: input.guestIc,
        guest_count: input.guestCount,
        check_in: input.checkIn,
        check_out: input.checkOut,
        total_nights: nightsBetween(input.checkIn, input.checkOut),
        total_amount: input.totalCents,
        deposit_amount: input.paidCents,
        deposit_method: input.method,
        // 'paid' is what secures the dates. deposit_amount says how much has been received.
        payment_status: 'paid',
        paid_at: input.paidCents > 0 ? now : null,
        balance_status: input.paidCents >= input.totalCents ? 'paid' : 'unpaid',
        admin_note: input.note,
    }).select().single();
    if (error) {
        if (error.code === EXCLUSION_VIOLATION) throw new AdminError(`${TAKEN} Someone may be paying for them on the website right now.`);
        throw error;
    }

    let booking = data as Booking;
    let warning = '';
    try {
        const eventId = await createBookingEvent(booking);
        const { error: linkError } = await db.from('bookings').update({ calendar_event_id: eventId }).eq('id', booking.id);
        if (linkError) throw linkError;
        booking = { ...booking, calendar_event_id: eventId };
        if (input.replaceEventId) await deleteCalendarEntry(input.replaceEventId);
    } catch (calendarError) {
        console.error(`Booking ${booking.id}: calendar update failed`, calendarError);
        warning += CALENDAR_WARNING;
    }
    await logActivity(admin, `Added ${booking.guest_name}, ${range(booking.check_in, booking.check_out)}, total ${rm(booking.total_amount)}, received ${rm(booking.deposit_amount)}`, booking.id);
    if (input.paidCents > 0) warning += await sendReceipt(booking, 'deposit');
    return { id: booking.id, warning };
}

/**
 * Closes any online payment page for the balance, so the guest cannot pay an old amount or
 * pay twice. If they already paid, that payment is recorded and the change stops.
 */
async function closeBalanceCheckout(booking: Booking): Promise<void> {
    if (booking.balance_status === 'paid' || !booking.balance_chip_purchase_id) return;
    let purchase;
    try {
        purchase = await getPurchase(booking.balance_chip_purchase_id);
        if (canCancelPurchase(purchase.status)) purchase = await cancelPurchase(purchase.id);
    } catch (error) {
        console.error(`Booking ${booking.id}: could not close the balance checkout`, error);
        throw new AdminError('CHIP could not be reached to close the guest\'s payment page, so nothing was changed. Try again in a moment.');
    }
    if (purchase.status === 'paid') {
        await settleBalance(booking);
        throw new AdminError('The guest has just paid the balance online. It has been recorded, so check the booking again.');
    }
    if (!isClosedUnpaidPurchase(purchase.status)) {
        throw new AdminError('The guest\'s online payment is being processed. Try again in a few minutes.');
    }
}

/** Matches the row only if its balance checkout has not changed since we closed it. */
const sameCheckout = (booking: Booking): [string, 'eq' | 'is', string | null] =>
    booking.balance_chip_purchase_id
        ? ['balance_chip_purchase_id', 'eq', booking.balance_chip_purchase_id]
        : ['balance_chip_purchase_id', 'is', null];

const CHANGED = 'The booking changed while you were editing it. Reload the page and try again.';

/** Records money received outside CHIP: the first payment of any size, or the whole balance. */
export async function recordPayment(admin: string, id: string, method: ManualMethod, amountCents: number): Promise<string> {
    const booking = await getBooking(id);
    if (booking.payment_status !== 'paid') throw new AdminError('Payments can only be recorded for a confirmed booking.');
    if (booking.balance_status === 'paid') throw new AdminError('This booking is already paid in full.');

    const now = new Date().toISOString();
    const first = booking.deposit_amount === 0;
    if (first && (amountCents <= 0 || amountCents > booking.total_amount)) {
        throw new AdminError(`Enter an amount up to the total of ${rm(booking.total_amount)}.`);
    }
    if (!first && amountCents !== balanceDue(booking)) {
        throw new AdminError(`The balance is ${rm(balanceDue(booking))}. Reload the page and try again.`);
    }
    await closeBalanceCheckout(booking);

    const change = first
        ? {
            deposit_amount: amountCents,
            deposit_method: method,
            paid_at: now,
            balance_status: amountCents >= booking.total_amount ? 'paid' : 'unpaid',
        }
        : { balance_status: 'paid', balance_method: method, balance_paid_at: now };
    const { data, error } = await getSupabase().from('bookings')
        .update({ ...change, balance_chip_purchase_id: null, balance_checkout_url: null, updated_at: now })
        .eq('id', id).eq('payment_status', 'paid').eq('balance_status', 'unpaid')
        .eq('deposit_amount', booking.deposit_amount).eq('total_amount', booking.total_amount)
        .filter(...sameCheckout(booking))
        .select().maybeSingle();
    if (error) throw error;
    if (!data) throw new AdminError(CHANGED);

    const paid = data as Booking;
    await logActivity(admin, `Recorded ${rm(amountCents)} by ${METHOD_TEXT[method]}`, id);
    let message = 'Payment recorded.';
    try {
        await updateBookingEvent(paid);
    } catch (calendarError) {
        console.error(`Booking ${id}: calendar update failed`, calendarError);
        message += CALENDAR_WARNING;
    }
    return message + await sendReceipt(paid, first ? 'deposit' : 'balance');
}

export async function changeStay(admin: string, id: string, checkIn: string, checkOut: string, totalCents: number): Promise<string> {
    const booking = await getBooking(id);
    if (booking.payment_status !== 'paid') throw new AdminError('Only a confirmed booking can be changed.');
    const settled = booking.balance_status === 'paid';
    if (settled && totalCents !== booking.total_amount) {
        throw new AdminError('This booking is paid in full, so its total stays the same. Settle any difference with the guest directly.');
    }
    if (totalCents < booking.deposit_amount) {
        throw new AdminError(`The total cannot be less than the ${rm(booking.deposit_amount)} already received.`);
    }
    if (checkIn === booking.check_in && checkOut === booking.check_out && totalCents === booking.total_amount) {
        throw new AdminError('Nothing has changed yet.');
    }

    await releaseStaleHolds(checkIn, checkOut);
    await requireFreeCalendar(checkIn, checkOut, [booking.calendar_event_id, booking.id.replace(/-/g, '')]);
    await closeBalanceCheckout(booking);

    const now = new Date().toISOString();
    const movedArrival = checkIn !== booking.check_in;
    const { data, error } = await getSupabase().from('bookings').update({
        check_in: checkIn,
        check_out: checkOut,
        total_nights: nightsBetween(checkIn, checkOut),
        total_amount: totalCents,
        ...(settled ? {} : {
            balance_status: booking.deposit_amount > 0 && booking.deposit_amount >= totalCents ? 'paid' : 'unpaid',
            balance_chip_purchase_id: null,
            balance_checkout_url: null,
        }),
        // Send the check-in morning reminder again for the new date.
        ...(movedArrival ? { balance_reminder_sent_at: null } : {}),
        updated_at: now,
    })
        .eq('id', id).eq('payment_status', 'paid').eq('balance_status', booking.balance_status)
        .eq('deposit_amount', booking.deposit_amount).eq('total_amount', booking.total_amount)
        .filter(...sameCheckout(booking))
        .select().maybeSingle();
    if (error) {
        if (error.code === EXCLUSION_VIOLATION) throw new AdminError(TAKEN);
        throw error;
    }
    if (!data) throw new AdminError(CHANGED);

    await logActivity(admin, `Changed stay from ${range(booking.check_in, booking.check_out)} (${rm(booking.total_amount)}) to ${range(checkIn, checkOut)} (${rm(totalCents)})`, id);
    try {
        await updateBookingEvent(data as Booking);
        return 'Booking updated.';
    } catch (calendarError) {
        console.error(`Booking ${id}: calendar update failed`, calendarError);
        return `Booking updated.${CALENDAR_WARNING}`;
    }
}

/** Cancels a booking and frees its nights. Payments and receipts are kept; refunds are made in CHIP. */
export async function cancelBooking(admin: string, id: string): Promise<string> {
    const booking = await getBooking(id);
    if (booking.payment_status === 'cancelled') throw new AdminError('This booking is already cancelled.');

    if (booking.payment_status === 'pending') {
        let result: Booking;
        try {
            result = await settleBooking(booking, true);
        } catch (error) {
            console.error(`Booking ${id}: could not close the checkout`, error);
            throw new AdminError('CHIP could not be reached to close the guest\'s payment page. Try again in a moment.');
        }
        if (result.payment_status === 'paid') throw new AdminError('The guest has just paid the deposit, so the booking is now confirmed. Check it before cancelling.');
        if (result.payment_status !== 'expired') throw new AdminError('The guest\'s payment is being processed. Try again in a few minutes.');
        await logActivity(admin, `Released unpaid hold for ${booking.guest_name}`, id);
        return 'Hold released. The dates are free again.';
    }
    if (booking.payment_status !== 'paid' && booking.payment_status !== 'refund_needed') {
        throw new AdminError('This booking is no longer active.');
    }

    const refund = booking.payment_status === 'refund_needed';
    if (!refund) await closeBalanceCheckout(booking);
    const { data, error } = await getSupabase().from('bookings')
        .update({ payment_status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('id', id).eq('payment_status', booking.payment_status).eq('balance_status', booking.balance_status)
        .filter(...sameCheckout(booking))
        .select('id').maybeSingle();
    if (error) throw error;
    if (!data) throw new AdminError(CHANGED);
    if (refund) {
        await logActivity(admin, `Marked ${booking.guest_name} as refunded`, id);
        return 'Marked as refunded.';
    }

    await logActivity(admin, `Cancelled ${booking.guest_name}, ${range(booking.check_in, booking.check_out)}`, id);
    try {
        if (booking.calendar_event_id) await deleteCalendarEntry(booking.calendar_event_id);
        return 'Booking cancelled. The dates are free again.';
    } catch (calendarError) {
        // The leftover event would keep the dates closed on the website.
        console.error(`Booking ${id}: could not remove the calendar event`, calendarError);
        return 'Booking cancelled, but its Google Calendar entry could not be removed. Delete it on the Calendar page to free the dates.';
    }
}

export async function saveNote(admin: string, id: string, note: string | null): Promise<void> {
    const { error } = await getSupabase().from('bookings').update({ admin_note: note, updated_at: new Date().toISOString() }).eq('id', id);
    if (error) throw error;
    await logActivity(admin, 'Updated the private note', id);
}

export async function readIc(admin: string, id: string): Promise<string | null> {
    const booking = await getBooking(id);
    await logActivity(admin, 'Viewed the IC number', id);
    return booking.guest_ic;
}

/** Closes nights for personal use. An unpaid website hold needs `overHold`, since that guest may still pay. */
export async function closeNights(admin: string, checkIn: string, checkOut: string, note: string, overHold: boolean): Promise<'closed' | 'hold'> {
    await releaseStaleHolds(checkIn, checkOut);
    const db = getSupabase();
    const { data, error } = await db.from('bookings').select('guest_name, check_in, check_out')
        .eq('payment_status', 'paid').lt('check_in', checkOut).gt('check_out', checkIn).limit(1);
    if (error) throw error;
    if (data.length > 0) {
        throw new AdminError(`${data[0].guest_name} is booked ${range(data[0].check_in, data[0].check_out)}. Change or cancel that booking first.`);
    }
    if (!overHold && (await findActiveBookings(checkIn, checkOut)).length > 0) return 'hold';
    await requireFreeCalendar(checkIn, checkOut);
    try {
        await createAdminBlock(checkIn, checkOut, note);
    } catch (calendarError) {
        console.error('Admin: could not close dates', calendarError);
        throw new AdminError('Google Calendar did not accept the change, so the dates are still open. Try again in a moment.');
    }
    await logActivity(admin, `Closed ${range(checkIn, checkOut)}${note ? ` (${note})` : ''}`);
    return 'closed';
}

/** Removes a calendar entry that blocks dates. Entries that belong to a booking must be cancelled there. */
export async function reopenNights(admin: string, eventId: string, checkIn: string, checkOut: string): Promise<void> {
    const entries = await listCalendarEntries(checkIn, checkOut).catch(() => {
        throw new AdminError('Google Calendar could not be reached. Try again in a moment.');
    });
    const entry = entries.find((item) => item.id === eventId);
    if (!entry) throw new AdminError('This calendar entry is already gone. Reload the page.');

    const uuid = /^[0-9a-f]{32}$/.test(eventId) ? eventId.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') : null;
    const { data, error } = await getSupabase().from('bookings').select('id').eq('payment_status', 'paid')
        .or(`calendar_event_id.eq."${eventId.replace(/[^\w@.-]/g, '')}"${uuid ? `,id.eq.${uuid}` : ''}`).limit(1);
    if (error) throw error;
    if (data.length > 0) throw new AdminError('This entry belongs to a booking. Cancel the booking instead.');
    try {
        await deleteCalendarEntry(eventId);
    } catch (calendarError) {
        console.error('Admin: could not reopen dates', calendarError);
        throw new AdminError('Google Calendar did not accept the change. Try again in a moment.');
    }
    await logActivity(admin, `Reopened ${range(entry.checkIn, entry.checkOut)} ("${entry.title}")`);
}

export async function setOnlineBooking(admin: string, on: boolean): Promise<void> {
    const { error } = await getSupabase().from('site_settings')
        .update({ online_booking: on, updated_at: new Date().toISOString() }).eq('id', 1).select('id').single();
    if (error) throw error;
    await logActivity(admin, on ? 'Turned on online booking and payment' : 'Changed the website to WhatsApp only');
}

export async function setNightlyRate(admin: string, cents: number): Promise<void> {
    const { error } = await getSupabase().from('price_settings')
        .update({ nightly_rate: cents, updated_at: new Date().toISOString() }).eq('id', 1).select('id').single();
    if (error) throw error;
    await logActivity(admin, `Set the normal rate to ${rm(cents)} a night`);
}

export async function addSpecialRate(admin: string, label: string, firstNight: string, lastNight: string, cents: number): Promise<void> {
    const { error } = await getSupabase().from('special_rates')
        .insert({ label, first_night: firstNight, last_night: lastNight, nightly_rate: cents });
    if (error?.code === EXCLUSION_VIOLATION) throw new AdminError('Another special rate already covers some of these nights.');
    if (error) throw error;
    await logActivity(admin, `Added special rate "${label}", ${range(firstNight, lastNight)}, ${rm(cents)} a night`);
}

export async function removeSpecialRate(admin: string, id: string): Promise<void> {
    const { data, error } = await getSupabase().from('special_rates').delete().eq('id', id).select('label').maybeSingle();
    if (error) throw error;
    if (data) await logActivity(admin, `Removed special rate "${data.label}"`);
}

