import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
    title: { default: 'Admin | Tuah Suci Homestay', template: '%s | Tuah Suci Admin' },
    description: 'Bookings, dates and prices.',
    robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
    alternates: { canonical: null },
    openGraph: null,
    twitter: null,
    keywords: null,
    // Installable on a phone's home screen. Replaces the public site's manifest, which does not offer an install.
    manifest: '/app-manifest',
    appleWebApp: { capable: true, title: 'Tuah Admin', statusBarStyle: 'default' },
};

export const viewport: Viewport = { themeColor: '#F2F7F8' };

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return <div lang="en" className="min-h-screen bg-cream text-ink">{children}</div>;
}
