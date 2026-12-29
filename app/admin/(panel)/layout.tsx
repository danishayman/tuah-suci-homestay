import Link from 'next/link';
import { requireAdmin } from '@/app/lib/admin/auth';
import AdminNav from '../components/AdminNav';
import LogOut from '../components/LogOut';

// Seconds, for every admin page and its actions. Recording a payment also sends the receipt and messages.
export const maxDuration = 60;

export default async function PanelLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    await requireAdmin();
    return (
        <>
            <header className="border-b border-line bg-white">
                <div className="mx-auto flex min-h-14 max-w-5xl items-center gap-4 px-4 sm:px-6 md:gap-8">
                    <Link href="/" className="font-playfair text-lg font-extrabold text-brand">Tuah Suci</Link>
                    <AdminNav />
                    <div className="ml-auto flex items-center gap-4 text-sm font-semibold text-ink-muted">
                        <Link href="/activity" className="py-3 hover:text-brand">Activity</Link>
                        <LogOut />
                    </div>
                </div>
            </header>
            <main className="mx-auto max-w-5xl px-4 pb-28 pt-6 sm:px-6 md:pb-16 md:pt-8">{children}</main>
        </>
    );
}
