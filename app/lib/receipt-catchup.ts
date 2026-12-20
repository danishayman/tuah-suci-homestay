// Morning safety net for receipts. SERVER ONLY.
// A receipt is normally issued and emailed the moment a payment is confirmed. If that
// failed (database or email outage), this issues what is missing and re-sends unsent
// receipt emails. Run daily by /api/cron/checkin-reminders.
import { getSupabase, Booking } from './supabase';
import { issueReceipt, type Receipt } from './receipts';
import { sendReceiptEmail } from './receipt-email';
import { sendTelegramPaymentDocuments } from './notify';

const LOOKBACK_DAYS = 7;
// Leave alone payments from the last few minutes: their own request may still be emailing.
const SETTLE_MINUTES = 15;

export type CatchUpResult = { issued: number; emailed: number; failed: number };

export async function catchUpReceipts(now: Date = new Date()): Promise<CatchUpResult> {
    const db = getSupabase();
    const since = new Date(now.getTime() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const settled = new Date(now.getTime() - SETTLE_MINUTES * 60 * 1000).toISOString();
    const sinceMs = Date.parse(since);
    const settledMs = Date.parse(settled);
    const inWindow = (time: string | null) => {
        const at = time ? Date.parse(time) : NaN;
        return at >= sinceMs && at < settledMs;
    };
    const result: CatchUpResult = { issued: 0, emailed: 0, failed: 0 };

    // 1. Payments confirmed without a receipt.
    const { data: bookingRows, error: bookingsError } = await db
        .from('bookings')
        .select('*')
        .eq('payment_status', 'paid')
        .or(`paid_at.gte.${since},balance_paid_at.gte.${since}`);
    if (bookingsError) throw bookingsError;
    const bookings = (bookingRows || []) as Booking[];

    if (bookings.length > 0) {
        const { data: existingRows, error: existingError } = await db
            .from('receipts')
            .select('booking_id, kind')
            .in('booking_id', bookings.map((b) => b.id));
        if (existingError) throw existingError;
        const existing = new Set((existingRows || []).map((r) => `${r.booking_id}:${r.kind}`));

        for (const booking of bookings) {
            const missing: ('deposit' | 'balance')[] = [];
            if (inWindow(booking.paid_at) && !existing.has(`${booking.id}:deposit`)) missing.push('deposit');
            if (
                booking.balance_status === 'paid' &&
                booking.total_amount > booking.deposit_amount &&
                inWindow(booking.balance_paid_at) &&
                !existing.has(`${booking.id}:balance`)
            ) {
                missing.push('balance');
            }
            for (const kind of missing) {
                try {
                    const issued = await issueReceipt(booking, kind);
                    result.issued += 1;
                    await sendTelegramPaymentDocuments(issued.booking, issued.receipt);
                } catch (error) {
                    result.failed += 1;
                    console.error(`Booking ${booking.id}: catch-up could not issue ${kind} receipt`, error);
                }
            }
        }
    }

    // 2. Receipts whose email has not gone out, including any just issued above.
    const { data: unsentRows, error: unsentError } = await db
        .from('receipts')
        .select('*')
        .is('emailed_at', null)
        .gte('paid_at', since)
        .lt('paid_at', settled)
        .order('paid_at');
    if (unsentError) throw unsentError;

    for (const receipt of (unsentRows || []) as Receipt[]) {
        try {
            const { data, error } = await db.from('bookings').select('*').eq('id', receipt.booking_id).single();
            if (error) throw error;
            if (!data.guest_email) continue;
            if (await sendReceiptEmail(data as Booking, receipt)) result.emailed += 1;
            else result.failed += 1;
        } catch (error) {
            result.failed += 1;
            console.error(`Receipt ${receipt.receipt_no}: catch-up email failed`, error);
        }
    }
    return result;
}
