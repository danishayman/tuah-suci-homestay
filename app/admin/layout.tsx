import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: { default: 'Admin | Tuah Suci Homestay', template: '%s | Tuah Suci Admin' },
    description: 'Bookings, dates and prices.',
    robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
    alternates: { canonical: null },
    openGraph: null,
    twitter: null,
    keywords: null,
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return <div lang="en" className="min-h-screen bg-cream text-ink">{children}</div>;
}
