import { NextResponse, type NextRequest } from 'next/server';

// admin.tuahsucihomestay.com shows the pages in app/admin. The main site never does.
// This only picks the pages: every admin page and action checks the login itself.
export function proxy(request: NextRequest) {
    const host = (request.headers.get('host') ?? '').toLowerCase();
    const { pathname } = request.nextUrl;
    const isAdminPath = pathname === '/admin' || pathname.startsWith('/admin/');

    if (!host.startsWith('admin.')) {
        return isAdminPath ? new NextResponse('Not found', { status: 404 }) : NextResponse.next();
    }
    // The guest API belongs to the main site.
    if (isAdminPath || pathname === '/api' || pathname.startsWith('/api/')) {
        return new NextResponse('Not found', { status: 404 });
    }

    const url = request.nextUrl.clone();
    url.pathname = pathname === '/' ? '/admin' : `/admin${pathname}`;
    const response = NextResponse.rewrite(url);
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('Referrer-Policy', 'same-origin');
    return response;
}

export const config = {
    // Everything except build files and files in public/ (which have an extension).
    matcher: ['/((?!_next/|_vercel/|.*\\.[a-zA-Z0-9]+$).*)', '/admin/:path*'],
};
