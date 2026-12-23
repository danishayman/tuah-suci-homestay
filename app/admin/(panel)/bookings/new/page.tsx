import type { Metadata } from 'next';
import { requireAdmin } from '@/app/lib/admin/auth';
import { listCalendarEntries } from '@/app/lib/calendar';
import { parseIsoDate } from '@/app/lib/dateFormat';
import { getPricing } from '@/app/lib/prices';
import { pageTitle } from '../../../components/styles';
import NewBookingForm from './NewBookingForm';

export const metadata: Metadata = { title: 'Add booking' };

export default async function NewBookingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    await requireAdmin();
    const params = await searchParams;
    const date = (name: string) => (parseIsoDate(params[name]) !== null ? (params[name] as string) : '');
    const checkIn = date('checkIn');
    const checkOut = date('checkOut');
    const [pricing, entries] = await Promise.all([
        getPricing(),
        typeof params.event === 'string' && checkIn && checkOut ? listCalendarEntries(checkIn, checkOut).catch(() => []) : [],
    ]);
    const replaces = entries.find((entry) => entry.id === params.event);

    return (
        <>
            <h1 className={pageTitle}>Add booking</h1>
            <p className="mt-1 max-w-prose text-sm text-ink-muted">For guests who booked on WhatsApp. Saving it closes the dates on the website and in Google Calendar.</p>
            <NewBookingForm pricing={pricing} checkIn={checkIn} checkOut={checkOut} replaces={replaces ? { id: replaces.id, title: replaces.title } : null} />
        </>
    );
}
