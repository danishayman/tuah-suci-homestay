// Lets the admin page be installed on a phone. Only the admin address serves this (see proxy.ts), so guests
// are never offered an install. Phones read it without the login, so keep private details out.
export const dynamic = 'force-static';

export function GET() {
    return Response.json({
        id: '/',
        name: 'Tuah Suci Admin',
        short_name: 'Tuah Admin',
        description: 'Bookings, dates and prices.',
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#F2F7F8',
        theme_color: '#F2F7F8',
        icons: [
            { src: '/web-app-manifest-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/web-app-manifest-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/admin-icon-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
    }, { headers: { 'Content-Type': 'application/manifest+json' } });
}
