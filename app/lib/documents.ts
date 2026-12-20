// Invoices and receipts as plain data. The email, the printable page and the PDF all
// render a DocumentView, so the three always show the same figures. No database here.
import type { Booking } from './supabase';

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

/** Malay first, English underneath, so the documents also work for foreign guests and claims. */
export type Label = { ms: string; en: string };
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

const MONTHS = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];

/** 2027-01-12 -> 12 Jan 2027 */
export function formatDay(ymd: string): string {
    const [year, month, day] = ymd.slice(0, 10).split('-').map(Number);
    return `${day} ${MONTHS[month - 1]} ${year}`;
}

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

/** A timestamp as the date in Malaysia: 12 Jan 2027 */
export const formatPaidDay = (iso: string) => formatDay(malaysiaParts(iso).ymd);

/** A timestamp in Malaysia time: 12 Jan 2027, 15:04 */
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
    deposit: { ms: 'Deposit booking', en: 'Booking deposit' },
    balance: { ms: 'Baki booking', en: 'Booking balance' },
};

const COMPUTER_GENERATED = 'Dokumen ni dibuat oleh komputer, tak perlu tandatangan. / Computer-generated document; no signature is required.';

const sortReceipts = (receipts: Receipt[]) =>
    [...receipts].sort(
        (a, b) => Date.parse(a.paid_at) - Date.parse(b.paid_at) || (a.kind === b.kind ? 0 : a.kind === 'deposit' ? -1 : 1)
    );

const stayRange = (booking: Booking) => `${formatDay(booking.check_in)} - ${formatDay(booking.check_out)}`;

function stayFields(booking: Booking): Field[] {
    return [
        { label: { ms: 'Check-in', en: 'Check-in' }, value: formatDay(booking.check_in) },
        { label: { ms: 'Check-out', en: 'Check-out' }, value: formatDay(booking.check_out) },
        { label: { ms: 'Malam', en: 'Nights' }, value: String(booking.total_nights) },
        { label: { ms: 'Tetamu', en: 'Guests' }, value: String(booking.guest_count) },
    ];
}

const party = (booking: Booking) => ({ name: booking.guest_name, email: booking.guest_email, phone: booking.guest_phone });

const paymentRows = (receipts: Receipt[]) =>
    receipts.map((receipt) => ({
        receiptNo: receipt.receipt_no,
        date: formatPaidDay(receipt.paid_at),
        description: receipt.kind === 'deposit' ? 'Deposit' : 'Baki',
        amount: formatMoney(receipt.amount),
    }));

const PAID_IN_FULL: Label = { ms: 'DAH BAYAR PENUH', en: 'PAID IN FULL' };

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
        title: { ms: 'INVOIS', en: 'INVOICE' },
        filename: `Invois-${number}.pdf`,
        meta: [
            { label: { ms: 'No. invois', en: 'Invoice no.' }, value: number, strong: true },
            { label: { ms: 'Tarikh', en: 'Date' }, value: formatPaidDay(issuedAt) },
            ...(outstanding > 0
                ? [{ label: { ms: 'Baki kena bayar', en: 'Balance due' }, value: formatDay(booking.check_in) }]
                : []),
        ],
        partyLabel: { ms: 'Kepada', en: 'Bill to' },
        party: party(booking),
        stay: stayFields(booking),
        items: [
            {
                description: { ms: 'Penginapan Tuah Suci Homestay', en: 'Accommodation' },
                detail: stayRange(booking),
                quantity: perNight ? `${nights} malam` : '1',
                unitPrice: formatMoney(perNight ? booking.total_amount / nights : booking.total_amount),
                amount: formatMoney(booking.total_amount),
            },
        ],
        totals: [{ label: { ms: 'Jumlah', en: 'Total' }, value: formatMoney(booking.total_amount), strong: true }],
        paymentsLabel: { ms: 'Bayaran yang dah masuk', en: 'Payments received' },
        payments: paymentRows(paid),
        summaryLabel: { ms: 'Ringkasan', en: 'Summary' },
        summary: [
            { label: { ms: 'Dah bayar', en: 'Amount paid' }, value: formatMoney(paidTotal) },
            { label: { ms: 'Baki kena bayar', en: 'Balance due' }, value: formatMoney(outstanding), strong: true },
        ],
        status:
            outstanding === 0
                ? { label: PAID_IN_FULL, paid: true }
                : { label: { ms: 'BAKI BELUM BAYAR', en: 'BALANCE DUE' }, paid: false },
        notes: [
            ...(outstanding > 0
                ? [
                      `Baki ${formatMoney(outstanding)} bayar online masa hari check-in (${formatDay(booking.check_in)}), sebelum ambil kunci.`,
                      'Deposit tak boleh refund kalau cancel booking.',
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
    const label = KIND_LABEL[receipt.kind];

    return {
        type: 'receipt',
        number: receipt.receipt_no,
        title: { ms: 'RESIT', en: 'RECEIPT' },
        filename: `Resit-${receipt.receipt_no}.pdf`,
        meta: [
            { label: { ms: 'No. resit', en: 'Receipt no.' }, value: receipt.receipt_no, strong: true },
            { label: { ms: 'Tarikh bayaran', en: 'Payment date' }, value: formatDateTime(receipt.paid_at) },
            { label: { ms: 'No. invois', en: 'Invoice no.' }, value: invoiceNo },
            { label: { ms: 'Kaedah bayaran', en: 'Payment method' }, value: 'Online (CHIP)' },
            ...(receipt.payment_ref
                ? [{ label: { ms: 'Rujukan bayaran', en: 'Payment reference' }, value: receipt.payment_ref }]
                : []),
        ],
        partyLabel: { ms: 'Terima daripada', en: 'Received from' },
        party: party(booking),
        stay: stayFields(booking),
        items: [
            {
                description: label,
                detail: `${booking.total_nights} malam, ${stayRange(booking)}`,
                quantity: '1',
                unitPrice: formatMoney(receipt.amount),
                amount: formatMoney(receipt.amount),
            },
        ],
        totals: [{ label: { ms: 'Jumlah dah masuk', en: 'Amount received' }, value: formatMoney(receipt.amount), strong: true }],
        paymentsLabel: { ms: 'Bayaran yang dah masuk', en: 'Payments received' },
        payments: paymentRows(upTo),
        summaryLabel: { ms: 'Ringkasan invois', en: 'Invoice summary' },
        summary: [
            { label: { ms: 'Jumlah invois', en: 'Invoice total' }, value: formatMoney(booking.total_amount) },
            { label: { ms: 'Dah bayar', en: 'Amount paid' }, value: formatMoney(paidTotal) },
            { label: { ms: 'Baki', en: 'Balance' }, value: formatMoney(outstanding), strong: true },
        ],
        status:
            outstanding === 0
                ? { label: PAID_IN_FULL, paid: true }
                : { label: { ms: 'DEPOSIT DAH MASUK', en: 'DEPOSIT RECEIVED' }, paid: false },
        notes: [
            ...(outstanding > 0
                ? [`Baki ${formatMoney(outstanding)} bayar online masa hari check-in (${formatDay(booking.check_in)}).`]
                : []),
            'Terima kasih sebab book dengan kami! / Thank you for your booking.',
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
