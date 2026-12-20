import { addDaysIso } from "./stayDates";
import { todayInMalaysia } from "./pricing";

type GoogleEvent = { start: { dateTime?: string; date?: string }; end: { dateTime?: string; date?: string } };
type BookedRange = { checkIn: string; checkOut: string };

async function fetchJson(url: string) {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error(`${url} responded ${response.status}`);
    return response.json();
}

const isoOf = (value: string) => value.includes("T") ? todayInMalaysia(new Date(value)) : value;

/** Every night from `from` (inclusive) to `to` (exclusive) that someone already holds. */
export async function loadBookedNights(from: string, to: string): Promise<Set<string>> {
    const [calendar, bookings] = await Promise.all([
        fetchJson(`/api/calendar-events?timeMin=${from}T00:00:00%2B08:00&timeMax=${to}T00:00:00%2B08:00`),
        fetchJson(`/api/check-availability?checkIn=${from}&checkOut=${to}`),
    ]);
    const ranges: BookedRange[] = [
        ...(calendar.events ?? []).map((e: GoogleEvent) => ({
            checkIn: isoOf(e.start.date ?? e.start.dateTime ?? ""),
            checkOut: isoOf(e.end.date ?? e.end.dateTime ?? ""),
        })),
        ...(bookings.conflictingBookings ?? []),
    ];
    const booked = new Set<string>();
    for (let night = from; night < to; night = addDaysIso(night, 1)) {
        if (ranges.some((r) => r.checkIn && night >= r.checkIn && night < r.checkOut)) booked.add(night);
    }
    return booked;
}
