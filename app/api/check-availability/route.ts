import { NextResponse } from 'next/server';
import { findActiveBookings } from '@/app/lib/bookings';
import { findCalendarBlocks } from '@/app/lib/calendar';
import { isAvailabilityWindow } from '@/app/lib/dateFormat';
import { allowRequest, requestSource } from '@/app/lib/request-limits';
import { ONLINE_BOOKING_PAUSED } from '@/app/lib/booking-mode';
import { isOnlineBookingOn } from '@/app/lib/site-settings';

export async function GET(request: Request) {
    if (!(await isOnlineBookingOn())) {
        return NextResponse.json({ error: ONLINE_BOOKING_PAUSED }, { status: 503 });
    }

    try {
        const { searchParams } = new URL(request.url);
        const checkIn = searchParams.get('checkIn');
        const checkOut = searchParams.get('checkOut');

        if (!checkIn || !checkOut || !isAvailabilityWindow(checkIn, checkOut)) {
            return NextResponse.json(
                { error: 'Use a valid date range of up to 93 days' },
                { status: 400 }
            );
        }
        if (!(await allowRequest('availability', requestSource(request)))) {
            return NextResponse.json({ error: 'Too many availability requests' }, { status: 429 });
        }

        // Paid bookings and pending ones whose payment hold is still running.
        // Half-open ranges [check_in, check_out): the checkout day is free.
        // Dates blocked by hand in Google Calendar count too, exactly as create-booking
        // checks them, so a guest learns the dates are taken before filling in the form.
        const [conflictingBookings, calendarBlocks] = await Promise.all([
            findActiveBookings(checkIn, checkOut),
            findCalendarBlocks(checkIn, checkOut),
        ]);

        return NextResponse.json({
            available: conflictingBookings.length === 0 && calendarBlocks.length === 0,
            conflictingBookings,
            calendarBlocks,
        });
    } catch (error) {
        console.error('Error checking availability:', error);
        return NextResponse.json(
            { error: 'Failed to check availability' },
            { status: 503 }
        );
    }
}
