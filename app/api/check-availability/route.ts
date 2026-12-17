import { NextResponse } from 'next/server';
import { findActiveBookings } from '@/app/lib/bookings';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const checkIn = searchParams.get('checkIn');
        const checkOut = searchParams.get('checkOut');

        if (!checkIn || !checkOut || !DATE_PATTERN.test(checkIn) || !DATE_PATTERN.test(checkOut)) {
            return NextResponse.json(
                { error: 'checkIn and checkOut are required (yyyy-MM-dd)' },
                { status: 400 }
            );
        }

        // Paid bookings and pending ones whose payment hold is still running.
        // Half-open ranges [check_in, check_out): the checkout day is free.
        const conflictingBookings = await findActiveBookings(checkIn, checkOut);

        return NextResponse.json({
            available: conflictingBookings.length === 0,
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
