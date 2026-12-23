// The prices set on the admin page. SERVER ONLY.
import { randomUUID } from 'node:crypto';
import { getSupabase } from './supabase';
import { DEFAULT_NIGHTLY_RATE_CENTS, todayInMalaysia, type Pricing } from './pricing';

/** Current prices. Throws if they cannot be loaded, so checkout never charges a guessed price. */
export async function getPricing(): Promise<Pricing> {
    const db = getSupabase();
    // Next.js saves database replies made while building a static page and reuses them, even after a
    // new deploy. A one-off header makes every read a fresh one. The pages themselves stay cached.
    const fresh = randomUUID();
    const [settings, rates] = await Promise.all([
        db.from('price_settings').select('nightly_rate').eq('id', 1).setHeader('x-read-id', fresh).single(),
        db.from('special_rates').select('label, first_night, last_night, nightly_rate')
            .gte('last_night', todayInMalaysia()).order('first_night').setHeader('x-read-id', fresh),
    ]);
    if (settings.error) throw settings.error;
    if (rates.error) throw rates.error;
    return {
        nightlyRate: settings.data.nightly_rate,
        specialRates: rates.data.map((rate) => ({
            label: rate.label,
            firstNight: rate.first_night,
            lastNight: rate.last_night,
            nightlyRate: rate.nightly_rate,
        })),
    };
}

/** Prices for public pages. Falls back to the default rate so an outage does not take the page down. */
export async function getDisplayPricing(): Promise<Pricing> {
    try {
        return await getPricing();
    } catch {
        console.error('Could not load prices, showing the default rate');
        return { nightlyRate: DEFAULT_NIGHTLY_RATE_CENTS, specialRates: [] };
    }
}
