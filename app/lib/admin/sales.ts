// Sales figures for the admin page. SERVER ONLY. Pages must call requireAdmin() first.
// Test bookings are left out. Money received is before refunds and CHIP fees.
import { getSupabase, type Booking } from '../supabase';
import { balanceDue, todayInMalaysia } from '../pricing';
import { addDaysTo, addMonthsTo, nightCount } from './dates';

const PAGE_SIZE = 500;
const COLUMNS = 'id, guest_name, guest_count, check_in, check_out, total_nights, total_amount, deposit_amount, payment_status, '
    + 'paid_at, balance_status, balance_paid_at, invoice_no, created_at, source, deposit_method, balance_method';

type SalesBooking = Pick<Booking,
    | 'id' | 'guest_name' | 'guest_count' | 'check_in' | 'check_out' | 'total_nights' | 'total_amount' | 'deposit_amount'
    | 'payment_status' | 'paid_at' | 'balance_status' | 'balance_paid_at' | 'invoice_no' | 'created_at' | 'source'
    | 'deposit_method' | 'balance_method'>;
type SalesReceipt = { receipt_no: string; booking_id: string; kind: 'deposit' | 'balance'; amount: number; paid_at: string };

export type SalesRow = SalesBooking & { deposit: number; balance: number; due: number };
export type SalesPayment = {
    booking: SalesRow;
    kind: 'Deposit' | 'Balance' | 'Full payment';
    method: Booking['deposit_method'];
    amount: number;
    paidAt: string;
    /** yyyy-MM-dd in Malaysia */
    paidOn: string;
    receipt: string | null;
};
export type Sales = { bookings: SalesRow[]; payments: SalesPayment[] };

export const STATUS_NAMES: Record<string, string> = {
    paid: 'Confirmed', pending: 'Deposit not paid yet', expired: 'Expired, never paid', cancelled: 'Cancelled', refund_needed: 'Refund needed',
};

export async function loadSales(): Promise<Sales> {
    const db = getSupabase();
    const [bookings, receipts] = await Promise.all([
        readAll<SalesBooking>('id', (after) => {
            const query = db.from('bookings').select(COLUMNS).eq('is_test', false).order('id').limit(PAGE_SIZE);
            return after ? query.gt('id', after) : query;
        }),
        readAll<SalesReceipt>('receipt_no', (after) => {
            const query = db.from('receipts').select('receipt_no, booking_id, kind, amount, paid_at').order('receipt_no').limit(PAGE_SIZE);
            return after ? query.gt('receipt_no', after) : query;
        }),
    ]);
    return buildSales(bookings, receipts);
}

/** Works out what each booking has paid. A receipt is the final word; without one, the booking itself says. */
export function buildSales(bookings: SalesBooking[], receipts: SalesReceipt[]): Sales {
    const receiptFor = new Map(receipts.map((receipt) => [`${receipt.booking_id}:${receipt.kind}`, receipt]));
    const payments: SalesPayment[] = [];
    const rows = bookings.map((booking) => {
        const depositReceipt = receiptFor.get(`${booking.id}:deposit`);
        const balanceReceipt = receiptFor.get(`${booking.id}:balance`);
        const confirmed = booking.payment_status === 'paid';
        const charge = balanceDue(booking);
        const deposit = depositReceipt?.amount ?? (booking.paid_at || confirmed ? booking.deposit_amount : 0);
        const balance = balanceReceipt?.amount ?? (booking.balance_paid_at || booking.balance_status === 'paid' ? charge : 0);
        const row: SalesRow = { ...booking, deposit, balance, due: confirmed ? Math.max(0, charge - balance) : 0 };
        const add = (kind: SalesPayment['kind'], amount: number, method: SalesPayment['method'], paidAt: string, receipt?: SalesReceipt) => {
            if (amount > 0) payments.push({ booking: row, kind, amount, method, paidAt, paidOn: todayInMalaysia(new Date(paidAt)), receipt: receipt?.receipt_no ?? null });
        };
        add(deposit >= booking.total_amount ? 'Full payment' : 'Deposit', deposit, booking.deposit_method,
            depositReceipt?.paid_at ?? booking.paid_at ?? booking.created_at, depositReceipt);
        add('Balance', balance, booking.balance_method,
            balanceReceipt?.paid_at ?? booking.balance_paid_at ?? booking.paid_at ?? booking.created_at, balanceReceipt);
        return row;
    });
    rows.sort((a, b) => b.check_in.localeCompare(a.check_in) || a.id.localeCompare(b.id));
    payments.sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt));
    return { bookings: rows, payments };
}

const sum = <T>(items: T[], value: (item: T) => number) => items.reduce((total, item) => total + value(item), 0);

/** Every year with a stay or a payment, and always the current one. Newest first. */
export function salesYears({ bookings, payments }: Sales): number[] {
    const years = new Set([todayInMalaysia(), ...bookings.map((booking) => booking.check_in), ...payments.map((payment) => payment.paidOn)]
        .map((date) => Number(date.slice(0, 4))));
    return [...years].sort((a, b) => b - a);
}

/** Money counts in the month it was paid, nights in the month they are slept, stays in the month they start. */
export function summariseYear({ bookings, payments }: Sales, year: number) {
    const inYear = (date: string) => date.startsWith(`${year}-`);
    const paid = payments.filter((payment) => inYear(payment.paidOn));
    const confirmed = bookings.filter((booking) => booking.payment_status === 'paid');
    const stays = confirmed.filter((booking) => inYear(booking.check_in));

    const nights = new Map<string, number>();
    for (const booking of confirmed) {
        for (let night = booking.check_in; night < booking.check_out; night = addDaysTo(night, 1)) {
            nights.set(night.slice(0, 7), (nights.get(night.slice(0, 7)) ?? 0) + 1);
        }
    }
    const months = Array.from({ length: 12 }, (_, index) => {
        const month = `${year}-${String(index + 1).padStart(2, '0')}`;
        return {
            month,
            received: sum(paid.filter((payment) => payment.paidOn.startsWith(month)), (payment) => payment.amount),
            stays: stays.filter((booking) => booking.check_in.startsWith(month)).length,
            nights: nights.get(month) ?? 0,
            days: nightCount(`${month}-01`, `${addMonthsTo(month, 1)}-01`),
        };
    });

    const owing = confirmed.filter((booking) => booking.due > 0);
    const stayNights = sum(stays, (booking) => booking.total_nights);
    return {
        payments: paid,
        months,
        received: sum(paid, (payment) => payment.amount),
        receivedFromCancelled: sum(paid.filter((payment) => payment.booking.payment_status !== 'paid'), (payment) => payment.amount),
        /** For every confirmed booking, whatever its year. */
        due: sum(owing, (booking) => booking.due),
        dueCount: owing.length,
        stays: stays.length,
        perNight: stayNights > 0 ? Math.round(sum(stays, (booking) => booking.total_amount) / stayNights) : null,
        methods: (['cash', 'transfer', 'chip'] as const)
            .map((method) => ({ method, amount: sum(paid.filter((payment) => payment.method === method), (payment) => payment.amount) }))
            .filter((item) => item.amount > 0),
        statuses: Object.keys(STATUS_NAMES)
            .map((status) => ({ status, count: bookings.filter((booking) => booking.payment_status === status && inYear(booking.check_in)).length }))
            .filter((item) => item.count > 0),
    };
}

/** Reads a whole table in pages, because Supabase returns at most 1,000 rows at a time. */
async function readAll<Row>(key: keyof Row, fetchPage: (after?: string) => PromiseLike<{ data: unknown; error: unknown }>): Promise<Row[]> {
    const rows: Row[] = [];
    let after: string | undefined;
    for (;;) {
        const { data, error } = await fetchPage(after);
        if (error || !data) throw error ?? new Error('Sales query returned no data');
        const page = data as Row[];
        rows.push(...page);
        if (page.length < PAGE_SIZE) return rows;
        after = String(page[page.length - 1][key]);
    }
}
