// CHIP Collect API client (https://docs.chip-in.asia/chip-collect).
// Test and live mode use the same URL; the mode is decided by which secret key is used.
import { BUSINESS } from './business';

const CHIP_API_URL = 'https://gate.chip-in.asia/api/v1';

export type ChipPurchase = {
    id: string;
    status: string; // created | viewed | paid | expired | cancelled | error | ...
    checkout_url: string;
    reference?: string;
    purchase?: { total?: number; currency?: string };
};

export const canCancelPurchase = (status: string) =>
    ['created', 'sent', 'viewed', 'error', 'blocked', 'overdue'].includes(status);

export const isClosedUnpaidPurchase = (status: string) => status === 'cancelled' || status === 'expired';

function credentials() {
    const secretKey = process.env.CHIP_SECRET_KEY;
    const brandId = process.env.CHIP_BRAND_ID;
    if (!secretKey || !brandId) {
        throw new Error('CHIP_SECRET_KEY and CHIP_BRAND_ID must be set');
    }
    return { secretKey, brandId };
}

async function chipFetch(path: string, init?: RequestInit): Promise<ChipPurchase> {
    const { secretKey } = credentials();
    const response = await fetch(`${CHIP_API_URL}${path}`, {
        ...init,
        headers: {
            Authorization: `Bearer ${secretKey}`,
            'Content-Type': 'application/json',
        },
        cache: 'no-store',
    });
    if (!response.ok) {
        throw new Error(`CHIP ${path} responded ${response.status}: ${await response.text()}`);
    }
    return response.json();
}

export async function createPurchase(params: {
    reference: string;
    email: string | null;
    fullName: string;
    productName: string;
    amountCents: number;
    dueAt: Date;
    returnUrl: string;
    callbackUrl?: string;
}): Promise<ChipPurchase> {
    const { brandId } = credentials();
    return chipFetch('/purchases/', {
        method: 'POST',
        body: JSON.stringify({
            brand_id: brandId,
            reference: params.reference,
            platform: 'web',
            // Guests get our own invoice and receipts (app/lib/receipt-email.ts), not CHIP's.
            send_receipt: false,
            // Use the merchant's inbox for CHIP's client email field when the guest has none.
            client: { email: params.email || BUSINESS.supportEmail, full_name: params.fullName },
            purchase: {
                currency: 'MYR',
                // Enforce the top-level `due` timestamp at the gateway.
                due_strict: true,
                products: [{ name: params.productName, price: params.amountCents, quantity: 1 }],
            },
            due: Math.floor(params.dueAt.getTime() / 1000),
            success_redirect: params.returnUrl,
            failure_redirect: params.returnUrl,
            cancel_redirect: params.returnUrl,
            ...(params.callbackUrl ? { success_callback: params.callbackUrl } : {}),
        }),
    });
}

export async function getPurchase(purchaseId: string): Promise<ChipPurchase> {
    return chipFetch(`/purchases/${encodeURIComponent(purchaseId)}/`);
}

export async function cancelPurchase(id: string) {
    try {
        return await chipFetch(`/purchases/${encodeURIComponent(id)}/cancel/`, { method: 'POST' });
    } catch (error) {
        // Payment, cancellation or expiry may have won the race at CHIP.
        const current = await getPurchase(id);
        if (canCancelPurchase(current.status)) throw error;
        return current;
    }
}
