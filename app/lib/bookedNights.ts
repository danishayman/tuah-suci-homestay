import { addDaysIso } from "./stayDates";
type BookedRange = { checkIn: string; checkOut: string };

async function fetchJson(url: string) {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error(`${url} responded ${response.status}`);
    return response.json();
}

/** Every night from `from` (inclusive) to `to` (exclusive) that someone already holds. */
export async function loadBookedNights(from: string, to: string): Promise<Set<string>> {
    const bookings = await fetchJson(`/api/check-availability?checkIn=${from}&checkOut=${to}`);
    const ranges: BookedRange[] = [
        ...(bookings.calendarBlocks ?? []),
        ...(bookings.conflictingBookings ?? []),
    ];
    const booked = new Set<string>();
    for (let night = from; night < to; night = addDaysIso(night, 1)) {
        if (ranges.some((r) => r.checkIn && night >= r.checkIn && night < r.checkOut)) booked.add(night);
    }
    return booked;
}
