'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarIcon, ChartIcon, HomeIcon, ListIcon, TagIcon } from '@/app/components/icons';

const LINKS = [
    { href: '/', label: 'Today', Icon: HomeIcon },
    { href: '/calendar', label: 'Calendar', Icon: CalendarIcon },
    { href: '/bookings', label: 'Bookings', Icon: ListIcon },
    { href: '/sales', label: 'Sales', Icon: ChartIcon },
    { href: '/prices', label: 'Prices', Icon: TagIcon },
];

/** A bar at the bottom of the screen on phones, links in the header on wider screens. */
export default function AdminNav() {
    const pathname = usePathname();
    return (
        <nav aria-label="Admin" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:static md:border-0 md:pb-0">
            <ul className="mx-auto grid max-w-md grid-cols-5 md:flex md:max-w-none md:gap-1">
                {LINKS.map(({ href, label, Icon }) => {
                    const active = href === '/' ? pathname === '/' || pathname === '/admin' : pathname.startsWith(href);
                    return (
                        <li key={href}>
                            <Link
                                href={href}
                                aria-current={active ? 'page' : undefined}
                                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold transition-colors focus-visible:-outline-offset-2 md:min-h-10 md:flex-row md:gap-2 md:rounded-lg md:px-3 md:text-sm ${active ? 'text-brand md:bg-wall' : 'text-ink-muted hover:text-brand'}`}
                            >
                                <Icon className="h-5 w-5" />
                                {label}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
