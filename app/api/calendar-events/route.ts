import { NextResponse } from 'next/server';
import { listBlockedEvents } from '@/app/lib/calendar';
import { isAvailabilityWindow } from '@/app/lib/dateFormat';
import { allowRequest, requestSource } from '@/app/lib/request-limits';
import { ONLINE_BOOKING_PAUSED } from '@/app/lib/booking-mode';
import { isOnlineBookingOn } from '@/app/lib/site-settings';

// Public endpoint used by the availability calendars. Calendar events now contain
// guest names and phone numbers, so only the blocked times are returned and every
// event is labelled simply "BOOKED".
export async function GET(request: Request) {
  if (!(await isOnlineBookingOn())) {
    return NextResponse.json({ error: ONLINE_BOOKING_PAUSED }, { status: 503 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const timeMin = searchParams.get('timeMin');
    const timeMax = searchParams.get('timeMax');
    const dateTime = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
    if (!timeMin || !timeMax || !dateTime.test(timeMin) || !dateTime.test(timeMax)
      || !isAvailabilityWindow(timeMin.slice(0, 10), timeMax.slice(0, 10))
      || Date.parse(timeMax) <= Date.parse(timeMin)) {
      return NextResponse.json({ error: 'Use a valid date range of up to 93 days' }, { status: 400 });
    }

    if (!process.env.GOOGLE_CALENDAR_ID) {
      return NextResponse.json(
        { error: 'Calendar ID not configured' },
        { status: 500 }
      );
    }
    if (!(await allowRequest('availability', requestSource(request)))) {
      return NextResponse.json({ error: 'Too many availability requests' }, { status: 429 });
    }

    const blocked = await listBlockedEvents(timeMin, timeMax);
    const events = blocked.map((event) => ({ summary: 'BOOKED', start: event.start, end: event.end }));

    return NextResponse.json({ events });
  } catch (error) {
    console.error('Error fetching calendar events:', error);
    return NextResponse.json(
      { error: 'Failed to fetch calendar events' },
      { status: 503 }
    );
  }
}
