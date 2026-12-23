// Date wording for the admin pages, in English. Safe to import in the browser.
const at = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
const wording = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });
const long = wording({ weekday: 'long', day: 'numeric', month: 'long' });
const month = wording({ month: 'long', year: 'numeric' });
const stamp = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kuala_Lumpur', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });

/** "Thursday 24 December" */
export const longDateEn = (ymd: string) => long.format(at(ymd)).replace(',', '');
/** "December 2026", from yyyy-MM */
export const monthName = (ym: string) => month.format(at(`${ym}-01`));
/** "24 Dec 2026, 3:05 pm", Malaysia time */
export const timeStamp = (iso: string) => stamp.format(new Date(iso));

export const addDaysTo = (ymd: string, days: number) => new Date(at(ymd).getTime() + days * 86_400_000).toISOString().slice(0, 10);
export const nightCount = (checkIn: string, checkOut: string) => Math.round((at(checkOut).getTime() - at(checkIn).getTime()) / 86_400_000);
export function addMonthsTo(ym: string, months: number): string {
    const [year, value] = ym.split('-').map(Number);
    return new Date(Date.UTC(year, value - 1 + months, 1)).toISOString().slice(0, 7);
}
/** The Sunday-to-Saturday weeks that cover a month. */
export function monthGrid(ym: string): string[] {
    const first = `${ym}-01`;
    const start = addDaysTo(first, -at(first).getUTCDay());
    const days = nightCount(start, `${addMonthsTo(ym, 1)}-01`);
    return Array.from({ length: Math.ceil(days / 7) * 7 }, (_, index) => addDaysTo(start, index));
}
export const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;
