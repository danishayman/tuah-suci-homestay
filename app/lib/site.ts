// Public URLs of this site.
export const SITE_URL = 'https://tuahsucihomestay.com';

// Keep local and preview payment flows separate from the canonical site.
export const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');

export function normalizeBookingId(value: unknown): string | null {
    return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
        ? value.toLowerCase() : null;
}

export function bookingStatusPath(id: string, document?: string) {
    const params = new URLSearchParams({ id });
    if (document) params.set('document', document);
    return `/booking/status?${params}`;
}

export function bookingDocumentPath(id: string, number: string, pdf = false) {
    const params = new URLSearchParams({ id, no: number });
    return `${pdf ? '/api/receipt-pdf' : '/booking/receipt'}?${params}`;
}

/** CHIP and guest emails receive a public booking reference. */
export const bookingStatusUrl = (id: string) => BASE_URL + bookingStatusPath(id);
export const bookingDocumentUrl = (id: string, number: string) => BASE_URL + bookingDocumentPath(id, number);

/** CHIP only calls public https URLs. Locally, the status page confirms payments instead. */
export const chipCallbackUrl = () => (BASE_URL.startsWith('https://') ? `${BASE_URL}/api/chip-callback` : undefined);
