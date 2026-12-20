// Prices and dates shared by the server and the booking pages. Safe to import in the browser.

export const PRICE_PER_NIGHT_CENTS = 35000; // RM350
export const MAX_GUESTS = 15;
// The deposit is paid online when booking, non-refundable, and deducted from the total.
// The balance is paid online from check-in day until check-out day.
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

/** True while the guest may pay the balance online: check-in day to check-out day, inclusive. */
export function isBalanceWindowOpen(checkIn: string, checkOut: string, today: string = todayInMalaysia()): boolean {
    return today >= checkIn && today <= checkOut;
}
