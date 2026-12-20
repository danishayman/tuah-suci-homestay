import { createHash } from 'node:crypto';
import { google } from 'googleapis';
import type { Booking } from './supabase';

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
    start: { dateTime?: string; date?: string };
    end: { dateTime?: string; date?: string };
};

function isBookingEvent(summary?: string | null) {
    const upper = (summary || '').toUpperCase();
    return upper.includes('BOOKED') || upper.includes('TEMPAHAN');
}

/** Calendar events that block dates, with every detail except the times stripped. */
export async function listBlockedEvents(timeMin: string, timeMax?: string): Promise<BlockedEvent[]> {
    const calendarId = process.env.GOOGLE_CALENDAR_ID;
    if (!calendarId) throw new Error('GOOGLE_CALENDAR_ID is not set');

    const response = await calendarClient().events.list({
        calendarId,
        timeMin,
        timeMax: timeMax || undefined,
        singleEvents: true,
        orderBy: 'startTime',
        maxResults: 250,
    });

    return (response.data.items || [])
        .filter((event) => isBookingEvent(event.summary))
        .map((event) => ({
            start: { dateTime: event.start?.dateTime ?? undefined, date: event.start?.date ?? undefined },
            end: { dateTime: event.end?.dateTime ?? undefined, date: event.end?.date ?? undefined },
        }));
}

function toLocalDate(point: { dateTime?: string; date?: string }): string | null {
    if (point.date) return point.date;
    if (!point.dateTime) return null;
    // en-CA formats as yyyy-MM-dd
    return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date(point.dateTime));
}

/** True when a manually-entered calendar event blocks any night of [checkIn, checkOut). */
export async function isBlockedInCalendar(checkIn: string, checkOut: string): Promise<boolean> {
    const events = await listBlockedEvents(
        new Date(`${checkIn}T00:00:00+08:00`).toISOString(),
        new Date(`${checkOut}T00:00:00+08:00`).toISOString()
    );
    return events.some((event) => {
        const start = toLocalDate(event.start);
        const end = toLocalDate(event.end);
        if (!start || !end) return false;
        // Event blocks nights [start, end); the stay needs nights [checkIn, checkOut).
        return start < checkOut && end > checkIn;
    });
}

const FULL_PAID = ' - FULL PAID';
// Events made before the wording changed end with this instead.
const OLD_FULL_PAID = ' - LUNAS';

function balanceLine(booking: Booking): string {
    const balance = (booking.total_amount - booking.deposit_amount) / 100;
    return booking.balance_status === 'paid'
        ? `Baki: RM${balance.toFixed(2)} (dah bayar)`
        : `Baki: RM${balance.toFixed(2)} (belum bayar - boleh bayar bila-bila masa sebelum check-in)`;
}

/** Adds the paid booking to the calendar as an all-day event. Returns the event id. */
export async function createBookingEvent(booking: Booking): Promise<string> {
    const calendarId = process.env.GOOGLE_CALENDAR_ID;
    if (!calendarId) throw new Error('GOOGLE_CALENDAR_ID is not set');

    // Deterministic id (hex is valid base32hex) so a repeated call cannot create a duplicate.
    const eventId = booking.id.replace(/-/g, '');
    try {
        await calendarClient().events.insert({
            calendarId,
            requestBody: {
                id: eventId,
                summary: `BOOKED - ${booking.guest_name} (${booking.guest_count} pax)`,
                description: [
                    `Nama: ${booking.guest_name}`,
                    `Phone: ${booking.guest_phone}`,
                    `Email: ${booking.guest_email}`,
                    `Pax: ${booking.guest_count}`,
                    `Malam: ${booking.total_nights}`,
                    `Total: RM${(booking.total_amount / 100).toFixed(2)}`,
                    `Deposit: RM${(booking.deposit_amount / 100).toFixed(2)} (dah bayar)`,
                    balanceLine(booking),
                    `Booking ID: ${booking.id}`,
                ].join('\n'),
                // All-day events use an exclusive end date, so checkout day stays free.
                start: { date: booking.check_in },
                end: { date: booking.check_out },
            },
        });
    } catch (error) {
        const status = (error as { code?: number; status?: number }).code ?? (error as { status?: number }).status;
        if (status !== 409) throw error; // 409 = event already exists
    }
    return eventId;
}

/** Marks the balance as paid on the booking's calendar event. */
export async function markBalancePaidInCalendar(booking: Booking): Promise<void> {
    const calendarId = process.env.GOOGLE_CALENDAR_ID;
    if (!calendarId || !booking.calendar_event_id) return;
    const calendar = calendarClient();
    const { data: event } = await calendar.events.get({ calendarId, eventId: booking.calendar_event_id });
    const description = (event.description || '')
        .split('\n')
        .filter((line) => !line.startsWith('Baki:'))
        .concat(balanceLine(booking))
        .join('\n');
    // Keep "BOOKED" (or "TEMPAHAN" on older events) in the title: it is what makes the event block dates.
    const summary = event.summary || `BOOKED - ${booking.guest_name}`;
    const alreadyMarked = summary.endsWith(FULL_PAID) || summary.endsWith(OLD_FULL_PAID);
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
    const until = new Intl.DateTimeFormat('en-GB', {
        timeZone: TIME_ZONE, dateStyle: 'medium', timeStyle: 'short',
    }).format(new Date(booking.pending_expires_at));
    try {
        await calendarClient().events.insert({
            calendarId: process.env.GOOGLE_CALENDAR_ID,
            sendUpdates: 'none',
            requestBody: {
                id: holdEventId(booking.id),
                summary: 'HOLD hingga ' + until + ' MYT',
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
