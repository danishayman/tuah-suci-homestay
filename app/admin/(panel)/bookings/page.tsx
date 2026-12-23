import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAdmin } from '@/app/lib/admin/auth';
import { BOOKING_FILTERS, BOOKINGS_PER_PAGE, listBookings, type BookingFilter } from '@/app/lib/admin/data';
import { plural } from '@/app/lib/admin/dates';
import BookingList from '../../components/BookingRow';
import { input, pageTitle, primaryButton, quietButton } from '../../components/styles';

export const metadata: Metadata = { title: 'Bookings' };

const NAMES: Record<BookingFilter, string> = { upcoming: 'Upcoming', unpaid: 'Balance due', past: 'Past', cancelled: 'Cancelled', all: 'All' };
const EMPTY: Record<BookingFilter, string> = {
    upcoming: 'No upcoming bookings. Add one when a guest books on WhatsApp.',
    unpaid: 'Nobody owes a balance.',
    past: 'No past stays yet.',
    cancelled: 'No cancelled or expired bookings.',
    all: 'No bookings yet. Add one when a guest books on WhatsApp.',
};

export default async function BookingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    await requireAdmin();
    const params = await searchParams;
    const search = typeof params.q === 'string' ? params.q.slice(0, 60) : '';
    const filter = BOOKING_FILTERS.find((name) => name === params.show) ?? (search ? 'all' : 'upcoming');
    const page = Math.min(1000, Math.max(1, Math.trunc(Number(params.page)) || 1));
    const { bookings, total } = await listBookings(filter, search, page);
    const pages = Math.ceil(total / BOOKINGS_PER_PAGE);
    const href = (show: string, toPage = 1) => `/bookings?${new URLSearchParams({ show, ...(search ? { q: search } : {}), ...(toPage > 1 ? { page: String(toPage) } : {}) })}`;

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className={pageTitle}>Bookings</h1>
                <Link href="/bookings/new" className={primaryButton}>Add booking</Link>
            </div>
            <form action="/bookings" className="mt-5 flex gap-2">
                <label htmlFor="q" className="sr-only">Search by name, phone, email or invoice number</label>
                <input id="q" name="q" type="search" defaultValue={search} maxLength={60} placeholder="Name, phone or invoice" className={input} />
                <button type="submit" className={quietButton}>Search</button>
            </form>
            <nav aria-label="Filter bookings" className="mt-4 flex gap-1 overflow-x-auto [scrollbar-width:none]">
                {BOOKING_FILTERS.map((name) => (
                    <Link key={name} href={href(name)} aria-current={name === filter ? 'page' : undefined}
                        className={`shrink-0 rounded-lg px-3 py-2.5 text-sm font-bold transition-colors focus-visible:-outline-offset-2 ${name === filter ? 'bg-brand text-white' : 'text-ink-muted hover:bg-wall'}`}>
                        {NAMES[name]}
                    </Link>
                ))}
            </nav>
            <p className="mt-4 text-sm text-ink-muted" role="status">{search ? `${plural(total, 'booking')} matching “${search}”` : plural(total, 'booking')}</p>
            <div className="mt-2">
                {bookings.length > 0 ? <BookingList bookings={bookings} /> : (
                    <p className="border-y border-line py-8 text-ink-muted">{search ? 'Nothing matches. Try part of the name or phone number, or choose All.' : EMPTY[filter]}</p>
                )}
            </div>
            {pages > 1 && (
                <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 text-sm font-semibold text-ink-muted">
                    {page > 1 ? <Link href={href(filter, page - 1)} className={quietButton}>Previous</Link> : <span />}
                    <span>Page {page} of {pages}</span>
                    {page < pages ? <Link href={href(filter, page + 1)} className={quietButton}>Next</Link> : <span />}
                </nav>
            )}
        </>
    );
}
