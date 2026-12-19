// Public URLs of this site.
export const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');

/** The guest's own page for a booking: payment status, and the balance button on check-in day. */
export const statusUrl = (bookingId: string) => `${BASE_URL}/booking/status?id=${bookingId}`;

/** CHIP only calls public https URLs. Locally, the status page confirms payments instead. */
export const chipCallbackUrl = () => (BASE_URL.startsWith('https://') ? `${BASE_URL}/api/chip-callback` : undefined);
