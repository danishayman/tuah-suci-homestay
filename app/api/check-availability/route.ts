import { ONLINE_BOOKING_ENABLED, ONLINE_BOOKING_PAUSED } from '@/app/lib/booking-mode';
import { NextResponse } from 'next/server';
import { findActiveBookings } from '@/app/lib/bookings';
import { isBlockedInCalendar } from '@/app/lib/calendar';
import { parseIsoDate } from '@/app/lib/dateFormat';

export async function GET(request: Request) {
    if (!ONLINE_BOOKING_ENABLED) {
        return NextResponse.json({ error: ONLINE_BOOKING_PAUSED }, { status: 503 });
    }

    try {
        const { searchParams } = new URL(request.url);
        const checkIn = searchParams.get('checkIn');
        const checkOut = searchParams.get('checkOut');

        if (!checkIn || !checkOut || parseIsoDate(checkIn) === null || parseIsoDate(checkOut) === null || checkIn >= checkOut) {
            return NextResponse.json(
                { error: 'Use valid yyyy-MM-dd dates with checkOut after checkIn' },
                { status: 400 }
            );
        }

        // Paid bookings and pending ones whose payment hold is still running.
        // Half-open ranges [check_in, check_out): the checkout day is free.
        // Dates blocked by hand in Google Calendar count too, exactly as create-booking
        // checks them, so a guest learns the dates are taken before filling in the form.
        const [conflictingBookings, blockedInCalendar] = await Promise.all([
            findActiveBookings(checkIn, checkOut),
            isBlockedInCalendar(checkIn, checkOut),
        ]);

        return NextResponse.json({
            available: conflictingBookings.length === 0 && !blockedInCalendar,
            conflictingBookings,
        });
    } catch (error) {
        console.error('Error checking availability:', error);
        return NextResponse.json(
            { error: 'Failed to check availability' },
            { status: 500 }
        );
    }
}
