// Every date shown to guests or the owner is dd-mm-yyyy. Dates are stored as yyyy-mm-dd
// (Malaysia time) and only formatted for display. Safe to import in the browser.

/** Validate a calendar date and return its timestamp at midnight UTC. */
export function parseIsoDate(value: unknown): number | null {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return null;
    const time = Date.parse(`${value}T00:00:00Z`);
    // Date.parse normalizes impossible dates, such as February 30.
    return Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== value ? null : time;
}

export function isAvailabilityWindow(start: string, end: string) {
    const from = parseIsoDate(start);
    const to = parseIsoDate(end);
    // The calendar loads a 31-day month plus 30 nights on either side.
    return from !== null && to !== null && to > from && to - from <= 93 * 86_400_000;
}

/** 2027-01-12 -> 12-01-2027 */
export function formatDate(ymd: string): string {
    const [year, month, day] = ymd.slice(0, 10).split('-');
    return `${day}-${month}-${year}`;
}
