import { ONLINE_BOOKING_ENABLED, ONLINE_BOOKING_PAUSED } from '@/app/lib/booking-mode';
import { NextResponse } from 'next/server';
import { listBlockedEvents } from '@/app/lib/calendar';

// Public endpoint used by the availability calendars. Calendar events now contain
// guest names and phone numbers, so only the blocked times are returned and every
// event is labelled simply "BOOKED".
export async function GET(request: Request) {
  if (!ONLINE_BOOKING_ENABLED) {
    return NextResponse.json({ error: ONLINE_BOOKING_PAUSED }, { status: 503 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const timeMin = searchParams.get('timeMin') || new Date().toISOString();
    const timeMax = searchParams.get('timeMax') || '';

    if (!process.env.GOOGLE_CALENDAR_ID) {
      return NextResponse.json(
        { error: 'Calendar ID not configured' },
        { status: 500 }
      );
    }

    const blocked = await listBlockedEvents(timeMin, timeMax);
    const events = blocked.map((event) => ({ summary: 'BOOKED', start: event.start, end: event.end }));

    return NextResponse.json({ events });
  } catch (error) {
    console.error('Error fetching calendar events:', error);
    return NextResponse.json(
      { error: 'Failed to fetch calendar events' },
      { status: 500 }
    );
  }
}
