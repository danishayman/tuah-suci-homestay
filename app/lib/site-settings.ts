// Choices made on the admin page. SERVER ONLY.
import { randomUUID } from 'node:crypto';
import { getSupabase } from './supabase';

/**
 * Whether guests can book and pay on the website. If the choice cannot be read, the answer is no:
 * WhatsApp still works, and nobody pays while online booking may be off.
 */
export async function isOnlineBookingOn(): Promise<boolean> {
    try {
        // The one-off header makes this a fresh read, also while a static page is built (see prices.ts).
        const { data, error } = await getSupabase().from('site_settings').select('online_booking')
            .eq('id', 1).setHeader('x-read-id', randomUUID()).single();
        if (error) throw error;
        return data.online_booking === true;
    } catch (error) {
        console.error('Could not read the online booking setting, showing WhatsApp only', error);
        return false;
    }
}
