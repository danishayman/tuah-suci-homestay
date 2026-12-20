import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { getSupabase } from './supabase';

export function requestSource(request: Request): string | null {
    const ip = process.env.VERCEL ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() : null;
    return ip && isIP(ip) ? createHash('sha256').update(ip).digest('hex') : null;
}

export async function allowRequest(scope: 'checkout' | 'availability', source: string | null) {
    const { data, error } = await getSupabase().rpc('allow_booking_request', {
        p_scope: scope,
        p_source: source,
        p_booking_id: null,
    });
    if (error) throw error;
    return data === true;
}
