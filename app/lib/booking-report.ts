import { todayInMalaysia } from './pricing';
import { getSupabase } from './supabase';

const PAGE_SIZE = 500;
const bookingStatusLabels: Record<string, string> = {
    paid: 'Confirmed',
    pending: 'Pending',
    expired: 'Expired',
    cancelled: 'Cancelled',
    refund_needed: 'Refund needed',
};

export async function buildBookingReport() {
    const db = getSupabase();
    const generatedAt = new Date().toISOString();
    const today = todayInMalaysia();

    const bookings = await readAll('id', (after) => {
        const query = db.from('bookings').select(
            'id, guest_name, guest_count, check_in, check_out, total_nights, total_amount, deposit_amount, payment_status, paid_at, balance_status, balance_paid_at, invoice_no, created_at',
        ).eq('is_test', false).order('id').limit(PAGE_SIZE);
        return after ? query.gt('id', after) : query;
    });
    const receipts = await readAll('receipt_no', (after) => {
        const query = db.from('receipts').select('receipt_no, booking_id, kind, amount, paid_at')
            .order('receipt_no').limit(PAGE_SIZE);
        return after ? query.gt('receipt_no', after) : query;
    });
    const receiptByPayment = new Map(receipts.map(receipt => [`${receipt.booking_id}:${receipt.kind}`, receipt]));

    const bookingRows: (string | number)[][] = [[
        'Guest', 'Check-in', 'Check-out', 'Guests', 'Nights', 'Booking status',
        'Invoice', 'Stay total (RM)', 'Deposit received (RM)', 'Balance received (RM)',
        'Outstanding balance (RM)', 'Booked at (MYT)', 'Booking ID',
    ]];
    const payments: {
        bookingId: string; guest: string; kind: string; amount: number; paidAt: string;
        invoice: string; receipt: string; status: string;
    }[] = [];
    let confirmed = 0;
    let upcoming = 0;
    let awaitingPayment = 0;
    let refundsNeeded = 0;
    let depositsReceived = 0;
    let balancesReceived = 0;
    let outstanding = 0;

    bookings.sort((a, b) => b.check_in.localeCompare(a.check_in) || a.id.localeCompare(b.id));
    for (const booking of bookings) {
        const status: string = booking.payment_status ?? 'unknown';
        const statusLabel = bookingStatusLabels[status] ?? 'Unknown';
        const invoice: string = booking.invoice_no ?? '';
        const depositReceipt = receiptByPayment.get(`${booking.id}:deposit`);
        const balanceReceipt = receiptByPayment.get(`${booking.id}:balance`);
        const depositPaid = depositReceipt?.paid_at ?? booking.paid_at;
        const balancePaid = balanceReceipt?.paid_at ?? booking.balance_paid_at;
        const balanceCharge = Math.max(0, booking.total_amount - booking.deposit_amount);
        const deposit = depositReceipt?.amount ?? (depositPaid || status === 'paid' ? booking.deposit_amount : 0);
        const balance = balanceReceipt?.amount ?? (balancePaid || booking.balance_status === 'paid' ? balanceCharge : 0);
        const due = status === 'paid' ? Math.max(0, balanceCharge - balance) : 0;

        if (status === 'paid') confirmed += 1;
        if (status === 'paid' && booking.check_in >= today) upcoming += 1;
        if (status === 'pending') awaitingPayment += 1;
        if (status === 'refund_needed') refundsNeeded += 1;
        depositsReceived += deposit;
        balancesReceived += balance;
        outstanding += due;

        bookingRows.push([
            booking.guest_name, booking.check_in, booking.check_out, booking.guest_count,
            booking.total_nights, statusLabel, invoice, booking.total_amount / 100, deposit / 100,
            balance / 100, due / 100, malaysiaTime(booking.created_at), booking.id,
        ]);
        if (deposit > 0) payments.push({
            bookingId: booking.id, guest: booking.guest_name, kind: 'Deposit', amount: deposit,
            paidAt: depositPaid ?? '', invoice, receipt: depositReceipt?.receipt_no ?? '', status: statusLabel,
        });
        if (balance > 0) payments.push({
            bookingId: booking.id, guest: booking.guest_name, kind: 'Balance', amount: balance,
            paidAt: balancePaid ?? '', invoice, receipt: balanceReceipt?.receipt_no ?? '', status: statusLabel,
        });
    }

    payments.sort((a, b) => b.paidAt.localeCompare(a.paidAt));
    return {
        bookings: bookingRows,
        payments: [
            ['Paid at (MYT)', 'Guest', 'Payment', 'Amount (RM)', 'Invoice', 'Receipt', 'Booking status', 'Booking ID'],
            ...payments.map(payment => [
                malaysiaTime(payment.paidAt), payment.guest, payment.kind, payment.amount / 100,
                payment.invoice, payment.receipt, payment.status, payment.bookingId,
            ]),
        ],
        summary: [
            ['Tuah Suci Homestay', 'Booking report'],
            ['Last synced (MYT)', malaysiaTime(generatedAt)],
            ['Booking records', bookings.length],
            ['Confirmed bookings', confirmed],
            ['Upcoming check-ins', upcoming],
            ['Pending checkouts', awaitingPayment],
            ['Bookings flagged for refund', refundsNeeded],
            ['Deposits received (RM)', depositsReceived / 100],
            ['Balances received (RM)', balancesReceived / 100],
            ['Gross payments received (RM)', (depositsReceived + balancesReceived) / 100],
            ['Outstanding from confirmed bookings (RM)', outstanding / 100],
            ['Coverage', 'Website and admin-page bookings, and recorded payments'],
            ['Gross payments', 'Before refunds and processing fees'],
        ],
    };
}

async function readAll<Key extends string, Row extends Record<Key, string>>(
    key: Key,
    fetchPage: (after?: string) => PromiseLike<{ data: Row[] | null; error: unknown }>,
) {
    const rows: Row[] = [];
    let after: string | undefined;
    for (;;) {
        const { data, error } = await fetchPage(after);
        if (error || !data) throw error ?? new Error('Booking report query returned no data');
        if (data.length === 0) return rows;
        rows.push(...data);
        after = data[data.length - 1][key];
    }
}

const dateTime = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'short', timeStyle: 'medium',
});

function malaysiaTime(value: string | null) {
    return value ? dateTime.format(new Date(value)) : '';
}
