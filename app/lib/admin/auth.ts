// Admin login: a one-time code by email, then a session cookie. SERVER ONLY.
import { createHash, createHmac, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { getSupabase } from '../supabase';
import { sendEmail } from '../email';
import { normalizeBookingId } from '../site';

const SESSION_COOKIE = 'tuah_admin';
const LOGIN_COOKIE = 'tuah_admin_login';
const SESSION_DAYS = 30;
const CODE_MINUTES = 10;
const CODES_PER_SOURCE_PER_HOUR = 5;
const CODES_PER_EMAIL_PER_HOUR = 15;

/** ADMIN_EMAILS: the people who may log in, separated by commas. */
function adminEmails(): string[] {
    return (process.env.ADMIN_EMAILS ?? '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean);
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

function hashCode(loginId: string, code: string) {
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY must be set');
    return createHmac('sha256', key).update(`tuah-suci-homestay:admin-login:v1:${loginId}:${code}`).digest('hex');
}

async function cookieOptions(maxAge: number) {
    const secure = process.env.VERCEL === '1' || (await headers()).get('x-forwarded-proto') === 'https';
    // No domain, so the cookie stays on the admin address and never reaches the public site.
    return { httpOnly: true, secure, sameSite: 'lax' as const, path: '/', maxAge };
}

/** Emails a code if the address is allowed. The caller cannot tell whether it was. */
export async function requestLoginCode(input: string): Promise<void> {
    const email = input.trim().toLowerCase();
    const loginId = randomUUID();
    const requestHeaders = await headers();
    const ip = process.env.VERCEL ? requestHeaders.get('x-vercel-forwarded-for')?.split(',')[0].trim() : null;
    const source = ip ? sha256(ip) : null;

    // The code only works in the browser that asked for it, so nobody else can use up its attempts.
    (await cookies()).set(LOGIN_COOKIE, loginId, await cookieOptions(CODE_MINUTES * 60));

    // Runs after the reply, so the response time does not reveal which addresses are allowed.
    after(async () => {
        try {
            if (!adminEmails().includes(email)) return;
            const db = getSupabase();
            const { data: recent, error } = await db.from('admin_login_codes').select('email, source')
                .gt('created_at', new Date(Date.now() - 3_600_000).toISOString());
            if (error) throw error;
            if (recent.filter((row) => row.email === email).length >= CODES_PER_EMAIL_PER_HOUR
                || (source && recent.filter((row) => row.source === source).length >= CODES_PER_SOURCE_PER_HOUR)) {
                console.error('Admin login: too many codes requested');
                return;
            }

            const code = String(randomInt(0, 100_000_000)).padStart(8, '0');
            const { error: insertError } = await db.from('admin_login_codes').insert({
                id: loginId,
                email,
                code_hash: hashCode(loginId, code),
                source,
                expires_at: new Date(Date.now() + CODE_MINUTES * 60_000).toISOString(),
            });
            if (insertError) throw insertError;

            const sent = await sendEmail({
                to: email,
                subject: 'Your Tuah Suci admin login code',
                html: `<div lang="en" style="font-family:Arial,sans-serif;color:#22292E">
<p>Your login code for the Tuah Suci Homestay admin page:</p>
<p style="font-size:30px;font-weight:bold;letter-spacing:4px;margin:16px 0">${code}</p>
<p>It works once, for ${CODE_MINUTES} minutes, in the browser where you asked for it. If you did not ask for it, ignore this email and do not share the code.</p>
</div>`,
            });
            if (!sent) console.error('Admin login: the code email could not be sent');

            const now = new Date().toISOString();
            await db.from('admin_login_codes').delete().lt('created_at', new Date(Date.now() - 86_400_000).toISOString());
            await db.from('admin_sessions').delete().lt('expires_at', now);
        } catch (error) {
            console.error('Admin login: could not issue a code', error);
        }
    });
}

/** Checks the code and starts a session. Returns false if it is wrong, used, or expired. */
export async function verifyLoginCode(input: string): Promise<boolean> {
    const jar = await cookies();
    const loginId = normalizeBookingId(jar.get(LOGIN_COOKIE)?.value); // checks that it is a UUID
    const code = input.replace(/\D/g, '');
    if (!loginId || code.length !== 8) return false;

    const db = getSupabase();
    const { data: email, error } = await db.rpc('use_admin_login_code', {
        p_id: loginId,
        p_code_hash: hashCode(loginId, code),
    });
    if (error) throw error;
    if (typeof email !== 'string' || !adminEmails().includes(email)) return false;

    const token = randomBytes(32).toString('base64url');
    const maxAge = SESSION_DAYS * 86_400;
    const { error: sessionError } = await db.from('admin_sessions').insert({
        token_hash: sha256(token),
        email,
        expires_at: new Date(Date.now() + maxAge * 1000).toISOString(),
    });
    if (sessionError) throw sessionError;
    jar.set(SESSION_COOKIE, token, await cookieOptions(maxAge));
    jar.delete(LOGIN_COOKIE);
    return true;
}

/** The logged-in admin's email, or null. Removing someone from ADMIN_EMAILS logs them out. */
export const currentAdmin = cache(async (): Promise<string | null> => {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!token || token.length > 100) return null;
    const { data, error } = await getSupabase().from('admin_sessions').select('email')
        .eq('token_hash', sha256(token)).gt('expires_at', new Date().toISOString()).maybeSingle();
    if (error) throw error;
    return data && adminEmails().includes(data.email) ? data.email : null;
});

/** Call first in every admin page. Actions use currentAdmin(), see app/admin/actions.ts. */
export async function requireAdmin(): Promise<string> {
    const email = await currentAdmin();
    if (!email) redirect('/login');
    return email;
}

export async function endSession(): Promise<void> {
    const jar = await cookies();
    const token = jar.get(SESSION_COOKIE)?.value;
    if (token) await getSupabase().from('admin_sessions').delete().eq('token_hash', sha256(token));
    jar.delete(SESSION_COOKIE);
}
