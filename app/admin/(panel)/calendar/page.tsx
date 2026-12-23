import type { Metadata } from 'next';
import { requireAdmin } from '@/app/lib/admin/auth';
import { loadCalendar } from '@/app/lib/admin/data';
import { addDaysTo, addMonthsTo, monthGrid } from '@/app/lib/admin/dates';
import { todayInMalaysia } from '@/app/lib/pricing';
import { pageTitle } from '../../components/styles';
import CalendarBoard from './CalendarBoard';

export const metadata: Metadata = { title: 'Calendar' };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ month?: string | string[] }> }) {
    await requireAdmin();
    const { month } = await searchParams;
    const today = todayInMalaysia();
    const thisMonth = today.slice(0, 7);
    const valid = typeof month === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(month);
    const shown = valid ? month : thisMonth;
    const days = monthGrid(shown);
    const { entries, calendarFailed } = await loadCalendar(days[0], addDaysTo(days[days.length - 1], 1));

    return (
        <>
            <h1 className={pageTitle}>Calendar</h1>
            <p className="mt-1 max-w-prose text-sm text-ink-muted">Each box is one night. Tap free nights to close them, or a taken night to see what it is.</p>
            {calendarFailed && (
                <p role="alert" className="mt-4 rounded-lg bg-booked-soft px-3 py-2.5 text-sm font-semibold text-danger">
                    Google Calendar could not be loaded, so closed dates are missing here. Reload the page in a moment.
                </p>
            )}
            <CalendarBoard today={today} month={shown} previous={addMonthsTo(shown, -1)} next={addMonthsTo(shown, 1)} days={days} entries={entries} />
        </>
    );
}
