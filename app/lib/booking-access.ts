import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { normalizeBookingId } from './site';
import { getSupabase, type Booking } from './supabase';

const DAY_SECONDS = 86_400;
const MIN_SESSION_SECONDS = 30 * DAY_SECONDS;
const MAX_SESSION_SECONDS = 365 * DAY_SECONDS;
export const INITIAL_BOOKING_ACCESS_VERSION = 1;
type BookingAccess = Pick<Booking, 'id' | 'access_version'>;

function signingSecret() {
    const secret = process.env.BOOKING_ACCESS_SECRET;
    if (secret !== undefined) {
        if (!/^[0-9a-f]{64}$/i.test(secret)) {
            throw new Error('BOOKING_ACCESS_SECRET must be 32 random bytes encoded as hex');
        }
        return Buffer.from(secret, 'hex');
    }
    // The database service credential is already trusted with every booking. Derive
    // a separate signing key so its raw value is never used to sign browser cookies.
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey || serviceKey.length < 32) {
        throw new Error('A booking signing secret or Supabase service role key is required');
    }
    return createHmac('sha256', serviceKey)
        .update('tuah-suci-homestay:booking-cookie-signing:v1')
        .digest();
}

function sign(id: string, expiry: string, version?: number) {
    const payload = version === undefined
        ? `booking:session:v2:${id}:${expiry}`
        : `booking:session:v3:${id}:${expiry}:${version}`;
    return createHmac('sha256', signingSecret())
        .update(payload)
        .digest('base64url');
}

function credential(id: string, expiresAt: number, version: number) {
    const expiry = Math.floor(expiresAt).toString(36);
    return `${expiry}.${version}.${sign(id, expiry, version)}`;
}

function credentialVersion(id: string, value: unknown): number | null {
    if (typeof value !== 'string' || value.length > 65) return null;
    const match = /^([0-9a-z]{1,10})\.(?:([1-9]\d{0,9})\.)?([A-Za-z0-9_-]{43})$/.exec(value);
    if (!match || Number.parseInt(match[1], 36) <= Date.now() / 1000) return null;
    const [, expiry, versionText, mac] = match;
    // Earlier cookie-based credentials work only until the first per-booking revocation.
    const version = versionText === undefined ? undefined : Number(versionText);
    if (version !== undefined && version > 2_147_483_647) return null;
    const expected = sign(id, expiry, version);
    return timingSafeEqual(Buffer.from(mac), Buffer.from(expected))
        ? version ?? INITIAL_BOOKING_ACCESS_VERSION : null;
}

async function bookingForCredential(id: string, value: unknown): Promise<BookingAccess | null> {
    const version = credentialVersion(id, value);
    if (version === null) return null;
    const { data, error } = await getSupabase().from('bookings')
        .select('id, access_version')
        .eq('id', id)
        .eq('access_version', version)
        .maybeSingle();
    if (error) throw error;
    return data;
}

const sessionCookieName = (id: string) => `tuah_booking_${id}`;

async function bookingSession(id: string) {
    return (await cookies()).get(sessionCookieName(id))?.value;
}

export async function authorizedBookingAccess(input: unknown): Promise<BookingAccess | null> {
    const id = normalizeBookingId(input);
    if (!id) return null;
    return bookingForCredential(id, await bookingSession(id));
}

export function issueBookingSession(id: string, version: number, checkOut: string) {
    const now = Date.now() / 1000;
    const checkout = Date.parse(checkOut + 'T00:00:00+08:00') / 1000;
    const maxAge = Math.floor(Math.min(MAX_SESSION_SECONDS, Math.max(now, checkout) - now + MIN_SESSION_SECONDS));
    return { value: credential(id, now + maxAge, version), maxAge };
}

export function setBookingSession(response: NextResponse, request: Request, id: string, session: ReturnType<typeof issueBookingSession>) {
    response.cookies.set(sessionCookieName(id), session.value, {
        httpOnly: true,
        secure: process.env.VERCEL === '1' || new URL(request.url).protocol === 'https:',
        sameSite: 'lax',
        path: '/',
        maxAge: session.maxAge,
    });
}
