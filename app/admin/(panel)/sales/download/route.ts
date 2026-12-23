import { currentAdmin } from '@/app/lib/admin/auth';
import { METHOD_TEXT } from '@/app/lib/admin/manage';
import { loadSales, STATUS_NAMES } from '@/app/lib/admin/sales';

type Cell = string | number | null;

const rm = (cents: number) => (cents / 100).toFixed(2);
const dateTime = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'short', timeStyle: 'short' });
const malaysiaTime = (iso: string) => dateTime.format(new Date(iso));

function toCsv(rows: Cell[][]): string {
    return rows.map((row) => row.map((cell) => {
        let text = String(cell ?? '');
        // Guests type their own names. A leading = + - @ would run as a formula in Excel.
        if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
        return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    }).join(',')).join('\r\n');
}

// Downloads a year of payments or bookings, to open in Excel or send to an accountant.
export async function GET(request: Request) {
    try {
        if (!(await currentAdmin())) return new Response('Log in first', { status: 401 });
        const params = new URL(request.url).searchParams;
        const list = params.get('list');
        const year = params.get('year') ?? '';
        if ((list !== 'payments' && list !== 'bookings') || !/^\d{4}$/.test(year)) return new Response('Not found', { status: 404 });

        const { bookings, payments } = await loadSales();
        const rows: Cell[][] = list === 'payments'
            ? [
                ['Paid at', 'Guest', 'Payment', 'Method', 'Amount (RM)', 'Invoice', 'Receipt', 'Booking status', 'Booking ID'],
                ...payments.filter((payment) => payment.paidOn.startsWith(year)).map((payment) => [
                    malaysiaTime(payment.paidAt), payment.booking.guest_name, payment.kind, METHOD_TEXT[payment.method], rm(payment.amount),
                    payment.booking.invoice_no, payment.receipt, STATUS_NAMES[payment.booking.payment_status] ?? '', payment.booking.id,
                ]),
            ]
            : [
                ['Guest', 'Check-in', 'Check-out', 'Guests', 'Nights', 'Booking status', 'Booked through', 'Invoice', 'Stay total (RM)',
                    'Deposit received (RM)', 'Balance received (RM)', 'Still to collect (RM)', 'Booked at', 'Booking ID'],
                ...bookings.filter((booking) => booking.check_in.startsWith(year)).map((booking) => [
                    booking.guest_name, booking.check_in, booking.check_out, booking.guest_count, booking.total_nights,
                    STATUS_NAMES[booking.payment_status] ?? '', booking.source === 'whatsapp' ? 'WhatsApp' : 'Website', booking.invoice_no,
                    rm(booking.total_amount), rm(booking.deposit), rm(booking.balance), rm(booking.due), malaysiaTime(booking.created_at), booking.id,
                ]),
            ];
        // The BOM makes Excel read names with special letters correctly.
        return new Response(`\uFEFF${toCsv(rows)}\r\n`, {
            headers: {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="tuah-suci-${list}-${year}.csv"`,
                'Cache-Control': 'private, no-store',
            },
        });
    } catch (error) {
        console.error('Sales download failed:', error);
        return new Response('The file could not be made. Try again.', { status: 500 });
    }
}
