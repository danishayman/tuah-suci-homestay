// Every date shown to guests or the owner is dd-mm-yyyy. Dates are stored as yyyy-mm-dd
// (Malaysia time) and only formatted for display. Safe to import in the browser.

/** 2027-01-12 -> 12-01-2027 */
export function formatDate(ymd: string): string {
    const [year, month, day] = ymd.slice(0, 10).split('-');
    return `${day}-${month}-${year}`;
}
