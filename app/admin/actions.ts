'use server';

import { revalidatePath } from 'next/cache';
import { currentAdmin, endSession, requestLoginCode, verifyLoginCode } from '@/app/lib/admin/auth';
import {
    addBooking, addSpecialRate, AdminError, cancelBooking, changeStay, closeNights, readIc, recordPayment,
    removeSpecialRate, reopenNights, saveNote, setNightlyRate, setOnlineBooking, type ManualMethod,
} from '@/app/lib/admin/manage';
import { parseIsoDate } from '@/app/lib/dateFormat';
import { normalizeBookingId } from '@/app/lib/site';
import { MAX_GUESTS } from '@/app/lib/pricing';

/**
 * `goTo` is a page for the browser to open. Actions must not use redirect(): Next resolves it
 * inside the server without the admin address, which lands on the public site's page instead.
 */
export type ActionState = { ok?: string; error?: string; confirmHold?: boolean; goTo?: string } | null;

const MAX_STAY_NIGHTS = 366;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const text = (form: FormData, name: string, max: number) => {
    const value = form.get(name);
    const trimmed = typeof value === 'string' ? value.trim() : '';
    if (trimmed.length > max) throw new AdminError('One of the answers is too long.');
    return trimmed;
};

function bookingId(form: FormData): string {
    const id = normalizeBookingId(form.get('id'));
    if (!id) throw new AdminError('This booking could not be found.');
    return id;
}

/** RM typed by a person, as cents. */
function money(form: FormData, name: string, label: string): number {
    const value = text(form, name, 12).replace(/,/g, '');
    if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) throw new AdminError(`Enter the ${label} in RM, for example 350 or 350.50.`);
    return Math.round(Number(value) * 100);
}

function stay(form: FormData) {
    const checkIn = text(form, 'checkIn', 10);
    const checkOut = text(form, 'checkOut', 10);
    const from = parseIsoDate(checkIn);
    const to = parseIsoDate(checkOut);
    if (from === null || to === null) throw new AdminError('Choose both dates.');
    if (to <= from) throw new AdminError('Check-out must be after check-in.');
    if ((to - from) / 86_400_000 > MAX_STAY_NIGHTS) throw new AdminError('That is more than a year. Check the dates.');
    return { checkIn, checkOut };
}

function method(form: FormData): ManualMethod {
    const value = form.get('method');
    if (value !== 'cash' && value !== 'transfer') throw new AdminError('Choose cash or bank transfer.');
    return value;
}

/** Checks the login, runs a change, and turns a known problem into a message. */
async function attempt(run: (admin: string) => Promise<ActionState>): Promise<ActionState> {
    try {
        const admin = await currentAdmin();
        if (!admin) return { error: 'You have been logged out, so nothing was changed. Reload this page to log in again.' };
        const result = await run(admin);
        revalidatePath('/admin', 'layout');
        return result;
    } catch (error) {
        if (error instanceof AdminError) {
            // Some refusals follow a real change, such as a payment that just arrived.
            revalidatePath('/admin', 'layout');
            return { error: error.message };
        }
        console.error('Admin action failed:', error);
        return { error: 'Something went wrong. Reload the page to see what was saved, then try again.' };
    }
}

export async function sendCodeAction(_: ActionState, form: FormData): Promise<ActionState> {
    const email = String(form.get('email') ?? '').trim();
    if (email.length > 254 || !EMAIL.test(email)) return { error: 'Enter your email address.' };
    await requestLoginCode(email);
    return { ok: email };
}

export async function verifyCodeAction(_: ActionState, form: FormData): Promise<ActionState> {
    let valid = false;
    try {
        valid = await verifyLoginCode(String(form.get('code') ?? ''));
    } catch (error) {
        console.error('Admin login failed:', error);
        return { error: 'The code could not be checked. Try again in a moment.' };
    }
    if (!valid) return { error: 'That code is wrong or has expired. After five tries you need a new one.' };
    return { goTo: '/' };
}

export async function logOutAction(): Promise<ActionState> {
    await endSession();
    return { goTo: '/login' };
}

export async function addBookingAction(_: ActionState, form: FormData): Promise<ActionState> {
    return attempt(async (admin) => {
        const guestName = text(form, 'guestName', 100);
        const guestPhone = text(form, 'guestPhone', 20);
        const guestEmail = text(form, 'guestEmail', 254);
        const guestIc = text(form, 'guestIc', 20).replace(/[^0-9a-z]/gi, '');
        const guestCount = Number(text(form, 'guestCount', 3));
        const digits = guestPhone.replace(/\D/g, '').length;
        if (!guestName) throw new AdminError('Enter the guest\'s name.');
        if (digits < 9 || digits > 15) throw new AdminError('Check the phone number.');
        if (guestEmail && !EMAIL.test(guestEmail)) throw new AdminError('Check the email address.');
        if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > MAX_GUESTS) throw new AdminError(`Enter 1 to ${MAX_GUESTS} guests.`);
        const { checkIn, checkOut } = stay(form);
        const totalCents = money(form, 'total', 'total');
        if (totalCents <= 0) throw new AdminError('The total must be more than RM0.');
        const paidCents = text(form, 'paid', 12) ? money(form, 'paid', 'amount received') : 0;
        if (paidCents > totalCents) throw new AdminError('The amount received is more than the total.');
        const { id, warning } = await addBooking(admin, {
            guestName, guestPhone, guestEmail: guestEmail || null, guestIc: guestIc || null, guestCount, checkIn, checkOut,
            totalCents, paidCents, method: paidCents > 0 ? method(form) : 'cash', note: text(form, 'note', 1000) || null,
            replaceEventId: text(form, 'replaceEventId', 1024) || null,
        });
        return { goTo: `/bookings/${id}?added=1${warning.includes('Google Calendar') ? '&calendar=failed' : ''}` };
    });
}

export async function recordPaymentAction(_: ActionState, form: FormData): Promise<ActionState> {
    return attempt(async (admin) => ({ ok: await recordPayment(admin, bookingId(form), method(form), money(form, 'amount', 'amount')) }));
}

export async function changeStayAction(_: ActionState, form: FormData): Promise<ActionState> {
    return attempt(async (admin) => {
        const { checkIn, checkOut } = stay(form);
        const total = money(form, 'total', 'total');
        if (total <= 0) throw new AdminError('The total must be more than RM0.');
        return { ok: await changeStay(admin, bookingId(form), checkIn, checkOut, total) };
    });
}

export async function cancelBookingAction(_: ActionState, form: FormData): Promise<ActionState> {
    return attempt(async (admin) => ({ ok: await cancelBooking(admin, bookingId(form)) }));
}

export async function saveNoteAction(_: ActionState, form: FormData): Promise<ActionState> {
    return attempt(async (admin) => {
        await saveNote(admin, bookingId(form), text(form, 'note', 1000) || null);
        return { ok: 'Note saved.' };
    });
}

export async function showIcAction(id: string): Promise<string | null> {
    const admin = await currentAdmin();
    const valid = normalizeBookingId(id);
    return admin && valid ? readIc(admin, valid) : null;
}

export async function closeNightsAction(_: ActionState, form: FormData): Promise<ActionState> {
    return attempt(async (admin) => {
        const { checkIn, checkOut } = stay(form);
        const result = await closeNights(admin, checkIn, checkOut, text(form, 'note', 60), form.get('overHold') === '1');
        if (result === 'hold') {
            return {
                confirmHold: true,
                error: 'A guest is paying for some of these nights on the website right now. If you close them and the guest still pays, you will need to refund them.',
            };
        }
        return { ok: 'Dates closed.' };
    });
}

export async function reopenNightsAction(_: ActionState, form: FormData): Promise<ActionState> {
    return attempt(async (admin) => {
        const { checkIn, checkOut } = stay(form);
        await reopenNights(admin, text(form, 'eventId', 1024), checkIn, checkOut);
        return { ok: 'Dates are open again.' };
    });
}

/** The public pages are built ahead of time, so rebuild them after a change they show. */
function refreshPublicPages() {
    revalidatePath('/', 'layout');
}

export async function setBookingModeAction(_: ActionState, form: FormData): Promise<ActionState> {
    return attempt(async (admin) => {
        const mode = form.get('mode');
        if (mode !== 'online' && mode !== 'whatsapp') throw new AdminError('Choose how guests can book.');
        await setOnlineBooking(admin, mode === 'online');
        refreshPublicPages();
        return { ok: mode === 'online' ? 'Guests can now book and pay on the website.' : 'The website now shows WhatsApp only.' };
    });
}

export async function setNightlyRateAction(_: ActionState, form: FormData): Promise<ActionState> {
    return attempt(async (admin) => {
        const cents = money(form, 'rate', 'price');
        if (cents < 100) throw new AdminError('The price must be at least RM1.');
        await setNightlyRate(admin, cents);
        refreshPublicPages();
        return { ok: 'Normal rate saved. The website now shows it.' };
    });
}

export async function addSpecialRateAction(_: ActionState, form: FormData): Promise<ActionState> {
    return attempt(async (admin) => {
        const label = text(form, 'label', 60);
        const firstNight = text(form, 'firstNight', 10);
        const lastNight = text(form, 'lastNight', 10);
        const from = parseIsoDate(firstNight);
        const to = parseIsoDate(lastNight);
        if (!label) throw new AdminError('Give the special rate a name.');
        if (from === null || to === null || to < from) throw new AdminError('Choose the first and last night, in order.');
        const cents = money(form, 'rate', 'price');
        if (cents < 100) throw new AdminError('The price must be at least RM1.');
        await addSpecialRate(admin, label, firstNight, lastNight, cents);
        refreshPublicPages();
        return { ok: 'Special rate added. The website now uses it.' };
    });
}

export async function removeSpecialRateAction(_: ActionState, form: FormData): Promise<ActionState> {
    return attempt(async (admin) => {
        const id = normalizeBookingId(form.get('id')); // checks that it is a UUID
        if (!id) throw new AdminError('This rate could not be found.');
        await removeSpecialRate(admin, id);
        refreshPublicPages();
        return { ok: 'Special rate removed.' };
    });
}
