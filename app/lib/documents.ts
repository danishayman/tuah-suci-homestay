// Invoices and receipts as plain data. The email, the printable page and the PDF all
// render a DocumentView, so the three always show the same figures. No database here.
import type { Booking, PaymentMethod } from './supabase';
import { formatDate } from './dateFormat';

export type ReceiptKind = 'deposit' | 'balance';

/** A row of the receipts table. */
export type Receipt = {
    receipt_no: string;
    booking_id: string;
    kind: ReceiptKind;
    amount: number; // cents
    paid_at: string;
    payment_ref: string | null;
    emailed_at: string | null;
    created_at: string;
};

/** Documents are in English only. */
export type Label = string;
export type Field = { label: Label; value: string; strong?: boolean };

export type DocumentType = 'invoice' | 'receipt';

export type DocumentView = {
    type: DocumentType;
    number: string;
    title: Label;
    filename: string;
    meta: Field[];
    partyLabel: Label;
    party: { name: string; email: string; phone: string };
    stay: Field[];
    items: { description: Label; detail: string; quantity: string; unitPrice: string; amount: string }[];
    totals: Field[];
    paymentsLabel: Label;
    payments: { receiptNo: string; date: string; description: string; amount: string }[];
    summaryLabel: Label;
    summary: Field[];
    status: { label: Label; paid: boolean };
    notes: string[];
};

// ---------------------------------------------------------------------------
// Formatting. Done by hand, not with the runtime's locale data, so the server,
// the browser and the PDF all print exactly the same text.
// ---------------------------------------------------------------------------

/** 2027-01-12 -> 12-01-2027 */
export const formatDay = formatDate;

function malaysiaParts(iso: string) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kuala_Lumpur',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(new Date(iso));
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
    return { ymd: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

/** A timestamp as the date in Malaysia: 12-01-2027 */
export const formatPaidDay = (iso: string) => formatDay(malaysiaParts(iso).ymd);

/** A timestamp in Malaysia time: 12-01-2027, 15:04 */
export function formatDateTime(iso: string): string {
    const { ymd, time } = malaysiaParts(iso);
    return `${formatDay(ymd)}, ${time}`;
}

/** Cents as RM1,050.00 */
export function formatMoney(cents: number): string {
    const ringgit = Math.floor(Math.abs(cents) / 100)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const sen = String(Math.abs(cents) % 100).padStart(2, '0');
    return `${cents < 0 ? '-' : ''}RM${ringgit}.${sen}`;
}

// ---------------------------------------------------------------------------

const KIND_LABEL: Record<ReceiptKind, Label> = {
    deposit: 'Booking deposit',
    balance: 'Booking balance',
};

const METHOD_LABEL: Record<PaymentMethod, Label> = {
    chip: 'Online (CHIP)',
    cash: 'Cash',
    transfer: 'Bank transfer',
};

const COMPUTER_GENERATED = 'This is a computer-generated document. No signature is required.';

const sortReceipts = (receipts: Receipt[]) =>
    [...receipts].sort(
        (a, b) => Date.parse(a.paid_at) - Date.parse(b.paid_at) || (a.kind === b.kind ? 0 : a.kind === 'deposit' ? -1 : 1)
    );

const stayRange = (booking: Booking) => `${formatDay(booking.check_in)} - ${formatDay(booking.check_out)}`;

function stayFields(booking: Booking): Field[] {
    return [
        { label: 'Check-in', value: formatDay(booking.check_in) },
        { label: 'Check-out', value: formatDay(booking.check_out) },
        { label: 'Nights', value: String(booking.total_nights) },
        { label: 'Guests', value: String(booking.guest_count) },
    ];
}

const party = (booking: Booking) => ({ name: booking.guest_name, email: booking.guest_email ?? '', phone: booking.guest_phone });

const paymentRows = (booking: Booking, receipts: Receipt[]) =>
    receipts.map((receipt) => ({
        receiptNo: receipt.receipt_no,
        date: formatPaidDay(receipt.paid_at),
        description: receipt.amount >= booking.total_amount ? 'Full payment' : receipt.kind === 'deposit' ? 'Deposit' : 'Balance',
        amount: formatMoney(receipt.amount),
    }));

const PAID_IN_FULL: Label = 'PAID IN FULL';

// Guests who booked through WhatsApp have no online booking page to pay on.
const paysOnline = (booking: Booking) => booking.source !== 'whatsapp';

function requireInvoiceNo(booking: Booking): string {
    if (!booking.invoice_no) throw new Error(`Booking ${booking.id} has no invoice number yet`);
    return booking.invoice_no;
}

/** The invoice for the whole stay, with every payment received so far. */
export function invoiceView(booking: Booking, receipts: Receipt[]): DocumentView {
    const number = requireInvoiceNo(booking);
    const paid = sortReceipts(receipts.filter((receipt) => receipt.booking_id === booking.id));
    const paidTotal = paid.reduce((sum, receipt) => sum + receipt.amount, 0);
    const outstanding = Math.max(0, booking.total_amount - paidTotal);
    const nights = booking.total_nights;
    const perNight = nights > 0 && booking.total_amount % nights === 0;
    const issuedAt = booking.invoice_issued_at || booking.paid_at || booking.created_at;

    return {
        type: 'invoice',
        number,
        title: 'INVOICE',
        filename: `Invoice-${number}.pdf`,
        meta: [
            { label: 'Invoice no.', value: number, strong: true },
            { label: 'Date', value: formatPaidDay(issuedAt) },
            ...(outstanding > 0
                ? [{ label: 'Balance due on', value: formatDay(booking.check_in) }]
                : []),
        ],
        partyLabel: 'Bill to',
        party: party(booking),
        stay: stayFields(booking),
        items: [
            {
                description: 'Accommodation at Tuah Suci Homestay',
                detail: stayRange(booking),
                quantity: perNight ? `${nights} ${nights === 1 ? 'night' : 'nights'}` : '1',
                unitPrice: formatMoney(perNight ? booking.total_amount / nights : booking.total_amount),
                amount: formatMoney(booking.total_amount),
            },
        ],
        totals: [{ label: 'Total', value: formatMoney(booking.total_amount), strong: true }],
        paymentsLabel: 'Payments received',
        payments: paymentRows(booking, paid),
        summaryLabel: 'Summary',
        summary: [
            { label: 'Amount paid', value: formatMoney(paidTotal) },
            { label: 'Balance due', value: formatMoney(outstanding), strong: true },
        ],
        status:
            outstanding === 0
                ? { label: PAID_IN_FULL, paid: true }
                : { label: 'BALANCE DUE', paid: false },
        notes: [
            ...(outstanding > 0
                ? [
                      `The balance of ${formatMoney(outstanding)} ${paysOnline(booking) ? 'can be paid online at any time, and is due' : 'is due'} on check-in day (${formatDay(booking.check_in)}) before collecting the keys.`,
                      'The deposit is non-refundable if the booking is cancelled.',
                  ]
                : []),
            COMPUTER_GENERATED,
        ],
    };
}

/** The receipt for one payment. Its summary counts only payments made up to that one. */
export function receiptView(booking: Booking, receipt: Receipt, receipts: Receipt[]): DocumentView {
    const invoiceNo = requireInvoiceNo(booking);
    const all = sortReceipts(receipts.filter((r) => r.booking_id === booking.id));
    const upTo = all.slice(0, all.findIndex((r) => r.receipt_no === receipt.receipt_no) + 1);
    const paidTotal = upTo.reduce((sum, r) => sum + r.amount, 0);
    const outstanding = Math.max(0, booking.total_amount - paidTotal);
    const label = receipt.amount >= booking.total_amount ? 'Full payment' : KIND_LABEL[receipt.kind];

    return {
        type: 'receipt',
        number: receipt.receipt_no,
        title: 'RECEIPT',
        filename: `Receipt-${receipt.receipt_no}.pdf`,
        meta: [
            { label: 'Receipt no.', value: receipt.receipt_no, strong: true },
            { label: 'Payment date', value: formatDateTime(receipt.paid_at) },
            { label: 'Invoice no.', value: invoiceNo },
            { label: 'Payment method', value: METHOD_LABEL[(receipt.kind === 'deposit' ? booking.deposit_method : booking.balance_method) ?? 'chip'] },
            ...(receipt.payment_ref
                ? [{ label: 'Payment reference', value: receipt.payment_ref }]
                : []),
        ],
        partyLabel: 'Received from',
        party: party(booking),
        stay: stayFields(booking),
        items: [
            {
                description: label,
                detail: `${booking.total_nights} ${booking.total_nights === 1 ? 'night' : 'nights'}, ${stayRange(booking)}`,
                quantity: '1',
                unitPrice: formatMoney(receipt.amount),
                amount: formatMoney(receipt.amount),
            },
        ],
        totals: [{ label: 'Amount received', value: formatMoney(receipt.amount), strong: true }],
        paymentsLabel: 'Payments received',
        payments: paymentRows(booking, upTo),
        summaryLabel: 'Invoice summary',
        summary: [
            { label: 'Invoice total', value: formatMoney(booking.total_amount) },
            { label: 'Amount paid', value: formatMoney(paidTotal) },
            { label: 'Balance', value: formatMoney(outstanding), strong: true },
        ],
        status:
            outstanding === 0
                ? { label: PAID_IN_FULL, paid: true }
                : { label: 'DEPOSIT RECEIVED', paid: false },
        notes: [
            ...(outstanding > 0
                ? [`The balance of ${formatMoney(outstanding)} ${paysOnline(booking) ? 'can be paid online at any time, and is due' : 'is due'} on check-in day (${formatDay(booking.check_in)}).`]
                : []),
            'Thank you for your booking.',
            COMPUTER_GENERATED,
        ],
    };
}

/** Every document a booking has: the invoice, then one receipt per payment. */
export function bookingDocuments(booking: Booking, receipts: Receipt[]): DocumentView[] {
    if (!booking.invoice_no) return [];
    const own = sortReceipts(receipts.filter((receipt) => receipt.booking_id === booking.id));
    return [invoiceView(booking, own), ...own.map((receipt) => receiptView(booking, receipt, own))];
}

/** One document of a booking by its number, or null if the booking has no such document. */
export function findDocument(booking: Booking, receipts: Receipt[], number: string): DocumentView | null {
    return bookingDocuments(booking, receipts).find((doc) => doc.number === number) ?? null;
}
