import Link from 'next/link';
import type { AdminBooking } from '@/app/lib/admin/data';
import { formatDate } from '@/app/lib/dateFormat';
import { balanceDue, formatRM } from '@/app/lib/pricing';

type StatusFields = Pick<AdminBooking, 'payment_status' | 'balance_status' | 'total_amount' | 'deposit_amount'>;

function statusOf(booking: StatusFields): { text: string; tone: string } {
    switch (booking.payment_status) {
        case 'paid':
            if (booking.balance_status === 'paid') return { text: 'Paid in full', tone: 'text-success' };
            if (booking.deposit_amount === 0) return { text: `No payment yet, ${formatRM(booking.total_amount)} due`, tone: 'text-warning' };
            return { text: `${formatRM(balanceDue(booking))} due`, tone: 'text-warning' };
        case 'pending': return { text: 'Deposit not paid yet', tone: 'text-warning' };
        case 'refund_needed': return { text: 'Refund needed', tone: 'text-danger' };
        case 'cancelled': return { text: 'Cancelled', tone: 'text-ink-muted' };
        default: return { text: 'Expired, never paid', tone: 'text-ink-muted' };
    }
}

export function BookingStatus({ booking }: { booking: StatusFields }) {
    const { text, tone } = statusOf(booking);
    return <span className={`text-sm font-bold tabular-nums ${tone}`}>{text}</span>;
}

export default function BookingList({ bookings }: { bookings: AdminBooking[] }) {
    return (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
            {bookings.map((booking) => (
                <li key={booking.id}>
                    <Link href={`/bookings/${booking.id}`} className="grid gap-x-6 gap-y-0.5 px-4 py-3.5 transition-colors hover:bg-wall focus-visible:-outline-offset-2 sm:grid-cols-[1fr_auto] sm:items-center">
                        <span className="min-w-0">
                            <span className="block truncate font-bold">
                                {booking.guest_name}
                                {booking.is_test && <span className="ml-2 text-xs font-semibold text-ink-muted">Test booking</span>}
                            </span>
                            <span className="block text-sm text-ink-muted tabular-nums">
                                {formatDate(booking.check_in)} to {formatDate(booking.check_out)}, {booking.total_nights} {booking.total_nights === 1 ? 'night' : 'nights'}, {booking.guest_count} {booking.guest_count === 1 ? 'guest' : 'guests'}
                            </span>
                        </span>
                        <BookingStatus booking={booking} />
                    </Link>
                </li>
            ))}
        </ul>
    );
}
