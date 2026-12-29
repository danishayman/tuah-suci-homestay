// Prices and dates shared by the server and the booking pages. Safe to import in the browser.

// Only used when the saved prices cannot be loaded for display. The real prices are set on
// the admin page; load them with app/lib/prices.ts.
export const DEFAULT_NIGHTLY_RATE_CENTS = 35000; // RM350

/** A higher or lower rate for some nights. Both dates are nights charged at this rate. */
export type SpecialRate = { label: string; firstNight: string; lastNight: string; nightlyRate: number };
export type Pricing = { nightlyRate: number; specialRates: SpecialRate[] };
export type QuoteLine = { label: string | null; nights: number; nightlyRate: number };

const DAY_MS = 86_400_000;

/** The price of a stay, night by night. The server and the booking pages both use this. */
export function quoteStay(pricing: Pricing, checkIn: string, checkOut: string): { nights: number; totalCents: number; lines: QuoteLine[] } {
    const lines: QuoteLine[] = [];
    let nights = 0;
    let totalCents = 0;
    const end = Date.parse(`${checkOut}T00:00:00Z`);
    for (let time = Date.parse(`${checkIn}T00:00:00Z`); time < end; time += DAY_MS) {
        const night = new Date(time).toISOString().slice(0, 10);
        const special = pricing.specialRates.find((rate) => night >= rate.firstNight && night <= rate.lastNight);
        const nightlyRate = special?.nightlyRate ?? pricing.nightlyRate;
        const label = special?.label ?? null;
        nights += 1;
        totalCents += nightlyRate;
        const line = lines.find((item) => item.label === label && item.nightlyRate === nightlyRate);
        if (line) line.nights += 1;
        else lines.push({ label, nights: 1, nightlyRate });
    }
    return { nights, totalCents, lines };
}

export const MAX_GUESTS = 15;
export const MAX_NIGHTS = 30;
// The deposit is paid online when booking, non-refundable, and deducted from the total.
// The balance can be paid online any time after the deposit, until check-out day.
export const DEPOSIT_CENTS = 5000; // RM50 for stays of up to DEPOSIT_FLAT_NIGHTS nights
export const DEPOSIT_FLAT_NIGHTS = 3; // each night after this adds another DEPOSIT_CENTS

/**
 * Deposit for a stay: RM50 for 1-3 nights, plus RM50 for each night after the third
 * (4 nights RM100, 5 nights RM150, 7 nights RM250). Never more than the total.
 */
export function depositFor(nights: number, totalCents: number): number {
    const extraNights = Math.max(0, nights - DEPOSIT_FLAT_NIGHTS);
    return Math.min(DEPOSIT_CENTS * (1 + extraNights), totalCents);
}

export const balanceDue = (booking: { total_amount: number; deposit_amount: number }) =>
    booking.total_amount - booking.deposit_amount;

export const formatRM = (cents: number) =>
    `RM${(cents / 100).toLocaleString('ms-MY', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** Today's date in Malaysia as yyyy-MM-dd. */
export function todayInMalaysia(now: Date = new Date()): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(now);
}

/** True while the guest may pay the balance online: any day up to and including check-out day. */
export function isBalanceWindowOpen(checkOut: string, today: string = todayInMalaysia()): boolean {
    return today <= checkOut;
}
