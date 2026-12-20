import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { buildBookingReport } from '@/app/lib/booking-report';

export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
    const secret = process.env.BOOKING_REPORT_SECRET;
    const supplied = Buffer.from(request.headers.get('authorization') ?? '');
    const expected = Buffer.from(`Bearer ${secret}`);
    if (!secret || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers });
    }

    try {
        return NextResponse.json(await buildBookingReport(), { headers });
    } catch {
        console.error('Could not build the Google Sheets booking report');
        return NextResponse.json({ error: 'Report unavailable' }, { status: 500, headers });
    }
}
