import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAdmin } from '@/app/lib/admin/auth';
import { loadActivity } from '@/app/lib/admin/data';
import { timeStamp } from '@/app/lib/admin/dates';
import { pageTitle, textLink } from '../../components/styles';

export const metadata: Metadata = { title: 'Activity' };

export default async function ActivityPage() {
    await requireAdmin();
    const activity = await loadActivity();
    return (
        <>
            <h1 className={pageTitle}>Activity</h1>
            <p className="mt-1 text-sm text-ink-muted">The last 100 changes made on these pages.</p>
            {activity.length === 0 ? <p className="mt-6 text-ink-muted">Nothing has been changed yet. Every change you or your family make is listed here.</p> : (
                <ul className="mt-5 divide-y divide-line border-y border-line text-sm">
                    {activity.map((item) => (
                        <li key={item.id} className="py-3">
                            <span className="block break-words font-semibold">{item.summary}</span>
                            <span className="block [overflow-wrap:anywhere] text-ink-muted">{timeStamp(item.created_at)}, {item.email}{item.booking_id && <>, <Link href={`/bookings/${item.booking_id}`} className={textLink}>open booking</Link></>}</span>
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}
