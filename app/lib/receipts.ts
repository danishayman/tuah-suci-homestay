// Issuing and reading receipts. SERVER ONLY (service-role database access).
import { getSupabase, Booking } from './supabase';
import type { Receipt, ReceiptKind } from './documents';
import { balanceDue } from './pricing';

export type { Receipt, ReceiptKind } from './documents';

/**
 * Issues the receipt for a payment that is already confirmed, and the booking's invoice
 * number if it has none. Calling it again for the same payment returns the same receipt,
 * so it is safe from every path that confirms a payment.
 * Returns the receipt and the booking with its invoice number.
 */
export async function issueReceipt(booking: Booking, kind: ReceiptKind): Promise<{ receipt: Receipt; booking: Booking }> {
    const paidAt = kind === 'deposit' ? booking.paid_at : booking.balance_paid_at;
    const amount = kind === 'deposit' ? booking.deposit_amount : balanceDue(booking);
    const paymentRef = kind === 'deposit' ? booking.payment_ref : booking.balance_chip_purchase_id;
    if (!paidAt || amount <= 0) {
        throw new Error(`Booking ${booking.id}: no ${kind} payment to issue a receipt for`);
    }

    const db = getSupabase();
    const { data, error } = await db.rpc('issue_receipt', {
        p_booking_id: booking.id,
        p_kind: kind,
        p_amount: amount,
        p_paid_at: paidAt,
        p_payment_ref: paymentRef,
    });
    if (error) throw error;
    const receipt = (Array.isArray(data) ? data[0] : data) as Receipt;

    const { data: updated, error: reloadError } = await db
        .from('bookings')
        .select('*')
        .eq('id', booking.id)
        .single();
    if (reloadError) throw reloadError;
    return { receipt, booking: updated as Booking };
}

/** All receipts of one booking, oldest payment first. */
export async function getReceipts(bookingId: string): Promise<Receipt[]> {
    const { data, error } = await getSupabase()
        .from('receipts')
        .select('*')
        .eq('booking_id', bookingId)
        .order('paid_at');
    if (error) throw error;
    return (data || []) as Receipt[];
}

export async function markReceiptEmailed(receiptNo: string): Promise<void> {
    const { error } = await getSupabase()
        .from('receipts')
        .update({ emailed_at: new Date().toISOString() })
        .eq('receipt_no', receiptNo);
    if (error) console.error(`Receipt ${receiptNo}: could not record that it was emailed`, error);
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A booking and its receipts, for showing its documents. The unguessable booking id is the
 * access token, as on the status page. Null if the id is malformed or unknown.
 */
export async function loadBookingDocuments(id: string): Promise<{ booking: Booking; receipts: Receipt[] } | null> {
    if (!UUID_PATTERN.test(id)) return null;
    const { data, error } = await getSupabase().from('bookings').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return { booking: data as Booking, receipts: await getReceipts(id) };
}
