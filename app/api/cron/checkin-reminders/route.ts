import { after, NextResponse } from 'next/server';
import { getSupabase, Booking } from '@/app/lib/supabase';
import { settleBooking, settleBalance } from '@/app/lib/bookings';
import { todayInMalaysia } from '@/app/lib/pricing';
import { sendBalanceReminder, sendCheckInSummary } from '@/app/lib/notify';
import { isOnlineBookingOn } from '@/app/lib/site-settings';
import { catchUpReceipts, type CatchUpResult } from '@/app/lib/receipt-catchup';

// Seconds. One run can check many bookings and send many emails.
export const maxDuration = 60;

/**
 * Runs every morning (vercel.json). For each confirmed booking checking in today:
 * emails the guest the link to pay the balance, once, and sends the owner a Telegram
 * summary of today's check-ins and whether each balance is paid. It also issues and
 * emails any receipt that failed when its payment was confirmed (receipt-catchup.ts).
 *
 * Vercel sends "Authorization: Bearer <CRON_SECRET>" when CRON_SECRET is set.
 */
export async function GET(request: Request) {
    const secret = process.env.CRON_SECRET;
    if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    after(reconcileHolds);
    after(async () => {
        const { error } = await getSupabase().from('booking_request_limits')
            .delete().lt('window_start', new Date(Date.now() - 86_400_000).toISOString());
        if (error) console.error('Could not clean up booking request counters');
    });

    // Separate from the reminders, so a failure in one does not stop the other.
    let receipts: CatchUpResult | { error: string };
    try {
        receipts = await catchUpReceipts();
    } catch (receiptError) {
        console.error('Receipt catch-up failed:', receiptError);
        receipts = { error: 'failed' };
    }

    try {
        const db = getSupabase();
        const today = todayInMalaysia();
        const { data, error } = await db
            .from('bookings')
            .select('*')
            .eq('payment_status', 'paid')
            .eq('check_in', today)
            .order('created_at');
        if (error) throw error;

        const onlineBooking = await isOnlineBookingOn();
        const checkIns: Booking[] = [];
        let emailed = 0;
        for (const row of (data || []) as Booking[]) {
            let booking = row;
            try {
                booking = await settleBalance(booking);
            } catch (settleError) {
                console.error(`Booking ${booking.id}: could not check balance with CHIP`, settleError);
            }

            if (onlineBooking && booking.source !== 'whatsapp' && booking.guest_email && booking.balance_status === 'unpaid' && !booking.balance_reminder_sent_at) {
                // Claim the reminder first so a repeated run cannot email twice.
                const { data: claimed } = await db
                    .from('bookings')
                    .update({ balance_reminder_sent_at: new Date().toISOString() })
                    .eq('id', booking.id)
                    .is('balance_reminder_sent_at', null)
                    .select('id')
                    .maybeSingle();
                if (claimed && (await sendBalanceReminder(booking))) emailed += 1;
            }
            checkIns.push(booking);
        }

        if (checkIns.length > 0) await sendCheckInSummary(today, checkIns);
        return NextResponse.json({ date: today, checkIns: checkIns.length, emailed, receipts });
    } catch (error) {
        console.error('Check-in reminder job failed:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

async function reconcileHolds() {
    // Catch abandoned checkouts even if nobody returns to those dates.
    try {
        const { data, error } = await getSupabase().from('bookings').select('*')
            .eq('payment_status', 'pending').lte('pending_expires_at', new Date().toISOString())
            .order('pending_expires_at').limit(25);
        if (error) throw error;
        for (const row of (data || []) as Booking[]) {
            try {
                await settleBooking(row);
            } catch {
                console.error('Could not reconcile hold', row.id);
            }
        }
    } catch {
        console.error('Hold catch-up failed');
    }
}
