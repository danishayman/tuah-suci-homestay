import { createHash } from 'node:crypto';
import { google } from 'googleapis';
import type { Booking } from './supabase';
import { formatDateTime } from './documents';
import { addDaysIso } from './stayDates';

const TIME_ZONE = 'Asia/Kuala_Lumpur';

// The service account needs "Make changes to events" on the calendar for inserts to work.
function calendarClient() {
    return google.calendar({
        version: 'v3',
        auth: new google.auth.JWT({
            email: process.env.GOOGLE_CLIENT_EMAIL,
            key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
            scopes: ['https://www.googleapis.com/auth/calendar.events'],
        }),
    });
}

export type BlockedEvent = {
    id: string;
    /** Private: may hold guest details. Never send it to a public page. */
    title: string;
    madeByAdmin: boolean;
    start: { dateTime?: string; date?: string };
    end: { dateTime?: string; date?: string };
};

// Marks dates closed from the admin page.
const ADMIN_BLOCK = 'tuahSuciAdminBlock';

function isBookingEvent(summary?: string | null) {
    const upper = (summary || '').toUpperCase();
    return upper.includes('BOOKED') || upper.includes('TEMPAHAN');
}

/** Calendar events that block dates. */
export async function listBlockedEvents(timeMin: string, timeMax?: string): Promise<BlockedEvent[]> {
    const calendarId = process.env.GOOGLE_CALENDAR_ID;
    if (!calendarId) throw new Error('GOOGLE_CALENDAR_ID is not set');

    const calendar = calendarClient();
    const blocked: BlockedEvent[] = [];
    let pageToken: string | undefined;
    for (let page = 0; page < 10; page++) {
        const { data } = await calendar.events.list({
            calendarId,
            timeMin,
            timeMax,
            pageToken,
            singleEvents: true,
            orderBy: 'startTime',
            maxResults: 250,
            fields: 'nextPageToken,items(id,summary,extendedProperties/private,start(date,dateTime),end(date,dateTime))',
        }, { timeout: 5000 });
        for (const event of data.items ?? []) {
            if (!isBookingEvent(event.summary)) continue;
            blocked.push({
                id: event.id ?? '',
                title: event.summary ?? '',
                madeByAdmin: event.extendedProperties?.private?.[ADMIN_BLOCK] === '1',
                start: { dateTime: event.start?.dateTime ?? undefined, date: event.start?.date ?? undefined },
                end: { dateTime: event.end?.dateTime ?? undefined, date: event.end?.date ?? undefined },
            });
        }
        pageToken = data.nextPageToken ?? undefined;
        if (!pageToken) return blocked;
    }
    throw new Error('Calendar conflict check exceeded its page limit');
}

function toLocalDate(point: { dateTime?: string; date?: string }): string | null {
    if (point.date) return point.date;
    if (!point.dateTime) return null;
    // en-CA formats as yyyy-MM-dd
    return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date(point.dateTime));
}

/** Events blocking any night of [checkIn, checkOut), as Malaysia dates. Admin page only: titles are private. */
export async function listCalendarEntries(checkIn: string, checkOut: string) {
    const events = await listBlockedEvents(
        new Date(`${checkIn}T00:00:00+08:00`).toISOString(),
        new Date(`${checkOut}T00:00:00+08:00`).toISOString()
    );
    return events.flatMap((event) => {
        const start = toLocalDate(event.start);
        const endDay = toLocalDate(event.end);
        // An entry with clock times that starts and ends on one day still takes that night.
        const end = start && endDay && endDay <= start ? addDaysIso(start, 1) : endDay;
        return start && end && start < checkOut && end > checkIn
            ? [{ id: event.id, title: event.title, madeByAdmin: event.madeByAdmin, checkIn: start, checkOut: end }]
            : [];
    });
}

/** Dates blocked in the calendar, with no event details. */
export async function findCalendarBlocks(checkIn: string, checkOut: string) {
    return (await listCalendarEntries(checkIn, checkOut)).map((entry) => ({ checkIn: entry.checkIn, checkOut: entry.checkOut }));
}

export async function isBlockedInCalendar(checkIn: string, checkOut: string): Promise<boolean> {
    return (await findCalendarBlocks(checkIn, checkOut)).length > 0;
}

const FULL_PAID = ' - PAID IN FULL';
// Events made before the wording changed end with this instead.
const OLD_FULL_PAID = ' - LUNAS';

function balanceLine(booking: Booking): string {
    const balance = (booking.total_amount - booking.deposit_amount) / 100;
    return booking.balance_status === 'paid'
        ? `Balance: RM${balance.toFixed(2)} (paid)`
        : `Balance: RM${balance.toFixed(2)} (unpaid, due before key collection on check-in day)`;
}

/** The booking as an all-day event. */
function bookingEventBody(booking: Booking) {
    const fullPaid = booking.balance_status === 'paid' ? FULL_PAID : '';
    return {
        summary: `BOOKED - ${booking.guest_name} (${booking.guest_count} pax)${fullPaid}`,
        description: [
            `Name: ${booking.guest_name}`,
            `Phone: ${booking.guest_phone}`,
            ...(booking.guest_email ? [`Email: ${booking.guest_email}`] : []),
            `Guests: ${booking.guest_count}`,
            `Nights: ${booking.total_nights}`,
            `Total: RM${(booking.total_amount / 100).toFixed(2)}`,
            ...(booking.deposit_amount > 0 ? [`Deposit: RM${(booking.deposit_amount / 100).toFixed(2)} (paid)`] : ['Deposit: none yet']),
            balanceLine(booking),
            `Booking ID: ${booking.id}`,
        ].join('\n'),
        // All-day events use an exclusive end date, so checkout day stays free.
        start: { date: booking.check_in },
        end: { date: booking.check_out },
    };
}

const errorStatus = (error: unknown) =>
    Number((error as { code?: number }).code ?? (error as { status?: number }).status);

function requireCalendarId() {
    const calendarId = process.env.GOOGLE_CALENDAR_ID;
    if (!calendarId) throw new Error('GOOGLE_CALENDAR_ID is not set');
    return calendarId;
}

/** Adds the paid booking to the calendar as an all-day event. Returns the event id. */
export async function createBookingEvent(booking: Booking): Promise<string> {
    const calendarId = requireCalendarId();
    // Deterministic id (hex is valid base32hex) so a repeated call cannot create a duplicate.
    const eventId = booking.id.replace(/-/g, '');
    try {
        await calendarClient().events.insert({
            calendarId,
            requestBody: { id: eventId, ...bookingEventBody(booking) },
        });
    } catch (error) {
        if (errorStatus(error) !== 409) throw error; // 409 = event already exists
    }
    return eventId;
}

/** Rewrites the booking's event after its dates or payments change on the admin page. */
export async function updateBookingEvent(booking: Booking): Promise<string> {
    if (!booking.calendar_event_id) return createBookingEvent(booking);
    await calendarClient().events.patch({
        calendarId: requireCalendarId(),
        eventId: booking.calendar_event_id,
        // 'confirmed' also brings back an event that was deleted by hand.
        requestBody: { ...bookingEventBody(booking), status: 'confirmed' },
    });
    return booking.calendar_event_id;
}

/** Closes nights for personal use. BOOKED in the title is what blocks the dates on the website. */
export async function createAdminBlock(checkIn: string, checkOut: string, note: string): Promise<void> {
    await calendarClient().events.insert({
        calendarId: requireCalendarId(),
        requestBody: {
            summary: `BOOKED - ${note || 'Personal use'}`,
            description: 'Closed from the admin page.',
            extendedProperties: { private: { [ADMIN_BLOCK]: '1' } },
            start: { date: checkIn },
            end: { date: checkOut },
        },
    });
}

/** Deletes a calendar entry. Google keeps it in the calendar's bin for 30 days. */
export async function deleteCalendarEntry(eventId: string): Promise<void> {
    try {
        await calendarClient().events.delete({ calendarId: requireCalendarId(), eventId, sendUpdates: 'none' });
    } catch (error) {
        if (![404, 410].includes(errorStatus(error))) throw error; // already gone
    }
}

/** Marks the balance as paid on the booking's calendar event. */
export async function markBalancePaidInCalendar(booking: Booking): Promise<void> {
    const calendarId = process.env.GOOGLE_CALENDAR_ID;
    if (!calendarId || !booking.calendar_event_id) return;
    const calendar = calendarClient();
    const { data: event } = await calendar.events.get({ calendarId, eventId: booking.calendar_event_id });
    const description = (event.description || '')
        .split('\n')
        .filter((line) => !line.startsWith('Baki:') && !line.startsWith('Balance:'))
        .concat(balanceLine(booking))
        .join('\n');
    // Keep "BOOKED" (or "TEMPAHAN" on older events) in the title: it is what makes the event block dates.
    const summary = event.summary || `BOOKED - ${booking.guest_name}`;
    const alreadyMarked = summary.endsWith(FULL_PAID) || summary.endsWith(' - FULL PAID') || summary.endsWith(OLD_FULL_PAID);
    await calendar.events.patch({
        calendarId,
        eventId: booking.calendar_event_id,
        requestBody: { summary: alreadyMarked ? summary : `${summary}${FULL_PAID}`, description },
    });
}

// Advisory only. Never match BOOKED/TEMPAHAN, even when cleanup is delayed.
function holdEventId(id: string) {
    return createHash('sha256').update('hold:' + id).digest('hex');
}

export async function addHoldEvent(booking: Booking) {
    if (!booking.pending_expires_at) return;
    const until = formatDateTime(booking.pending_expires_at);
    try {
        await calendarClient().events.insert({
            calendarId: process.env.GOOGLE_CALENDAR_ID,
            sendUpdates: 'none',
            requestBody: {
                id: holdEventId(booking.id),
                summary: 'HOLD until ' + until + ' MYT',
                transparency: 'transparent',
                reminders: { useDefault: false },
                start: { date: booking.check_in },
                end: { date: booking.check_out },
            },
        });
    } catch {
        console.error('Could not display temporary calendar hold', booking.id);
    }
}

export async function removeHoldEvent(id: string) {
    try {
        await calendarClient().events.delete({
            calendarId: process.env.GOOGLE_CALENDAR_ID,
            eventId: holdEventId(id),
            sendUpdates: 'none',
        });
    } catch (error) {
        if (![404, 410].includes(Number((error as { code?: number }).code))) {
            console.error('Could not remove temporary calendar hold', id);
        }
    }
}
