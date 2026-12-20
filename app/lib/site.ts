// Public URLs of this site.
export const SITE_URL = 'https://tuahsucihomestay.com';

// Keep local and preview payment flows separate from the canonical site.
export const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');

/** The guest's own page for a booking: payment status, and the balance button until check-out day. */
export const statusUrl = (bookingId: string) => `${BASE_URL}/booking/status?id=${bookingId}`;

/** CHIP only calls public https URLs. Locally, the status page confirms payments instead. */
export const chipCallbackUrl = () => (BASE_URL.startsWith('https://') ? `${BASE_URL}/api/chip-callback` : undefined);

/** The printable page of one invoice or receipt. The booking id is the access token. */
export const documentUrl = (bookingId: string, number: string) =>
    `${BASE_URL}/booking/receipt?id=${bookingId}&no=${encodeURIComponent(number)}`;

/** The PDF of one invoice or receipt, as a download. */
export const documentPdfUrl = (bookingId: string, number: string) =>
    `${BASE_URL}/api/receipt-pdf?id=${bookingId}&no=${encodeURIComponent(number)}`;
