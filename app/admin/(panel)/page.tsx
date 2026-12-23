import Link from 'next/link';
import { requireAdmin } from '@/app/lib/admin/auth';
import { loadToday, type AdminBooking } from '@/app/lib/admin/data';
import { longDateEn } from '@/app/lib/admin/dates';
import BookingList from '../components/BookingRow';
import { pageTitle, primaryButton, quietButton, sectionTitle, textLink } from '../components/styles';

const UPCOMING_SHOWN = 5;

function Section({ title, bookings, note }: { title: string; bookings: AdminBooking[]; note?: string }) {
    if (bookings.length === 0) return null;
    return (
        <section className="mt-8">
            <h2 className={sectionTitle}>{title}</h2>
            {note && <p className="mt-0.5 text-sm text-ink-muted">{note}</p>}
            <div className="mt-3"><BookingList bookings={bookings} /></div>
        </section>
    );
}

export default async function TodayPage() {
    await requireAdmin();
    const { today, arriving, leaving, staying, upcoming, holds, refunds, overdue } = await loadToday();
    const quiet = arriving.length + leaving.length + staying.length === 0;

    return (
        <>
            <h1 className={pageTitle}>{longDateEn(today)}</h1>
            {quiet && <p className="mt-2 text-ink-muted">No one is arriving, leaving or staying today.</p>}
            <div className="mt-4 flex flex-wrap gap-3">
                <Link href="/bookings/new" className={primaryButton}>Add booking</Link>
                <Link href="/calendar" className={quietButton}>Close dates</Link>
            </div>

            <Section title="Refund needed" bookings={refunds} note="These guests paid after someone else took the dates. Refund them in the CHIP portal, then open the booking to mark it as refunded." />
            <Section title="Arriving today" bookings={arriving} note="Check-in from 3.00 pm. Collect any balance before handing over the keys." />
            <Section title="Leaving today" bookings={leaving} note="Check-out by 12.00 noon." />
            <Section title="Staying tonight" bookings={staying} />
            <Section title="Paying now" bookings={holds} note="These dates are held for 15 minutes while the guest pays the deposit." />
            <Section title="Stay ended, balance not recorded" bookings={overdue} />
            <Section title="Coming up" bookings={upcoming.slice(0, UPCOMING_SHOWN)} />
            {upcoming.length === 0 && <p className="mt-8 text-ink-muted">No bookings are coming up yet.</p>}
            {upcoming.length > UPCOMING_SHOWN && (
                <p className="mt-3 text-sm"><Link href="/bookings" className={textLink}>See all {upcoming.length} upcoming bookings</Link></p>
            )}
        </>
    );
}
