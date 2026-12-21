import { ONLINE_BOOKING_ENABLED, ONLINE_BOOKING_PAUSED } from '@/app/lib/booking-mode';
import { createHash } from 'node:crypto';
import { HOLD_COOKIE, HOLD_MINUTES } from '@/app/lib/hold';
import { after, NextResponse } from 'next/server';
import { getSupabase, Booking } from '@/app/lib/supabase';
import { cancelPurchase, createPurchase, isClosedUnpaidPurchase } from '@/app/lib/chip';
import { addHoldEvent, isBlockedInCalendar } from '@/app/lib/calendar';
import {
    chipCallbackUrl,
    depositFor,
    findActiveBookings,
    releaseStaleHolds,
    statusUrl,
    MAX_NIGHTS,
    PRICE_PER_NIGHT_CENTS,
} from '@/app/lib/bookings';
import { MAX_GUESTS, todayInMalaysia } from '@/app/lib/pricing';
import { formatDate, parseIsoDate } from '@/app/lib/dateFormat';
const DAY_MS = 24 * 60 * 60 * 1000;
const TAKEN_MESSAGE = 'Tarikh ni dah ditempah. Pilih tarikh lain ya.';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
    if (!ONLINE_BOOKING_ENABLED) {
        return NextResponse.json({ error: ONLINE_BOOKING_PAUSED }, { status: 503 });
    }

    try {
        const body = await request.json();
        const guestName = String(body.guestName ?? '').trim();
        const guestPhone = String(body.guestPhone ?? '').trim();
        const guestEmail = String(body.guestEmail ?? '').trim();
        const guestIc = String(body.guestIc ?? '').trim();
        const guestCount = Number(body.guestCount);
        const checkIn: string = body.checkIn;
        const checkOut: string = body.checkOut;

        if (!guestName || !guestPhone || !guestEmail || !guestIc || !checkIn || !checkOut) {
            return fail('Isi semua bahagian wajib dulu ya.', 400);
        }
        if (guestName.length > 100 || guestIc.length > 20 || guestEmail.length > 254) {
            return fail('Maklumat terlalu panjang. Cuba pendekkan sikit.', 400);
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)) {
            return fail('Semak semula alamat e-mel.', 400);
        }
        const phoneDigits = guestPhone.replace(/\D/g, '').length;
        if (guestPhone.length > 20 || phoneDigits < 9 || phoneDigits > 15) {
            return fail('Semak semula nombor telefon.', 400);
        }
        if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > MAX_GUESTS) {
            return fail(`Masukkan bilangan tetamu dari 1 hingga ${MAX_GUESTS}.`, 400);
        }

        const checkInTime = parseIsoDate(checkIn);
        const checkOutTime = parseIsoDate(checkOut);
        if (checkInTime === null || checkOutTime === null) {
            return fail('Semak semula tarikh pilihan.', 400);
        }
        if (checkOutTime <= checkInTime) {
            return fail('Tarikh check-out mesti selepas tarikh check-in.', 400);
        }
        if (checkIn < todayInMalaysia()) {
            return fail('Tarikh check-in dah lepas.', 400);
        }

        // The price is always computed here, never taken from the browser.
        const totalNights = Math.round((checkOutTime - checkInTime) / DAY_MS);
        if (totalNights > MAX_NIGHTS) {
            return fail(`Boleh tempah sampai ${MAX_NIGHTS} malam.`, 400);
        }
        const totalAmountCents = totalNights * PRICE_PER_NIGHT_CENTS;
        // Only the deposit is charged now; the balance can be paid online any time up to check-out day.
        const depositCents = depositFor(totalNights, totalAmountCents);

        // Free up dates held by abandoned checkouts, then check both sources of bookings.
        await releaseStaleHolds(checkIn, checkOut);
        if ((await findActiveBookings(checkIn, checkOut)).length > 0) {
            return fail(TAKEN_MESSAGE, 409);
        }
        if (await isBlockedInCalendar(checkIn, checkOut)) {
            return fail(TAKEN_MESSAGE, 409);
        }

        const db = getSupabase();
        const holdExpiresAt = new Date((Math.floor(Date.now() / 1000) + HOLD_MINUTES * 60) * 1000);
        const ip = process.env.VERCEL ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() : null;
        const source = ip ? createHash('sha256').update(ip).digest('hex') : null;
        const { data, error: insertError } = await db
            .from('bookings')
            .insert({
                ...(source ? { hold_source: source } : {}),
                guest_name: guestName,
                guest_phone: guestPhone,
                guest_email: guestEmail,
                guest_ic: guestIc,
                guest_count: guestCount,
                check_in: checkIn,
                check_out: checkOut,
                total_nights: totalNights,
                total_amount: totalAmountCents,
                deposit_amount: depositCents,
                balance_status: depositCents >= totalAmountCents ? 'paid' : 'unpaid',
                payment_status: 'pending',
                pending_expires_at: holdExpiresAt.toISOString(),
            })
            .select()
            .single();

        if (insertError) {
            if (insertError.code === 'P1501') {
                return fail('Masih ada tempahan sementara. Sambung bayar atau tunggu sampai tempohnya tamat.', 429);
            }
            if (insertError.code === 'P1502') {
                return fail('Dah terlalu banyak percubaan. Cuba lagi nanti atau WhatsApp kami.', 429);
            }
            // 23P01: the database constraint caught a simultaneous booking for the same dates.
            if (insertError.code === '23P01') return fail(TAKEN_MESSAGE, 409);
            console.error('Error inserting booking:', insertError);
            return fail('Tempahan tak berjaya. Cuba lagi ya.', 500);
        }
        const booking = data as Booking;

        let purchase;
        try {
            purchase = await createPurchase({
                reference: booking.id,
                email: guestEmail,
                fullName: guestName,
                productName: `Tuah Suci Homestay - deposit ${totalNights} malam (${formatDate(checkIn)} sampai ${formatDate(checkOut)})`,
                amountCents: depositCents,
                dueAt: holdExpiresAt,
                returnUrl: statusUrl(booking.id),
                callbackUrl: chipCallbackUrl(),
            });
        } catch (chipError) {
            console.error('CHIP error:', chipError);
            await db.from('bookings').delete().eq('id', booking.id);
            return fail('Tak dapat mulakan bayaran. Cuba lagi.', 500);
        }

        const { data: linked, error: linkError } = await db
            .from('bookings')
            .update({ chip_purchase_id: purchase.id, checkout_url: purchase.checkout_url })
            .eq('id', booking.id)
            .eq('payment_status', 'pending')
            .select('id')
            .maybeSingle();
        if (linkError || !linked) {
            // Without the purchase id we could never confirm the payment, so do not send the guest to pay.
            console.error('Error linking CHIP purchase:', linkError);
            const closed = await cancelPurchase(purchase.id);
            if (isClosedUnpaidPurchase(closed.status)) {
                await db.from('bookings').delete().eq('id', booking.id).eq('payment_status', 'pending');
            }
            return fail('Tempahan tak berjaya. Cuba lagi ya.', 500);
        }

        after(() => addHoldEvent(booking));
        const response = NextResponse.json({
            paymentUrl: purchase.checkout_url,
            bookingId: booking.id,
            totalNights,
            totalAmount: totalAmountCents / 100,
            depositAmount: depositCents / 100,
        });
        response.cookies.set(HOLD_COOKIE, booking.id, {
            httpOnly: true, sameSite: 'lax', secure: new URL(request.url).protocol === 'https:',
            path: '/api', expires: holdExpiresAt,
        });
        return response;
    } catch (error) {
        console.error('Error creating booking:', error);
        return fail('Ada masalah di pihak kami. Cuba lagi sebentar lagi.', 500);
    }
}
