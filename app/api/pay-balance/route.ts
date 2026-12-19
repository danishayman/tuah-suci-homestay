import { NextResponse } from 'next/server';
import { getSupabase, Booking } from '@/app/lib/supabase';
import { startBalancePayment } from '@/app/lib/bookings';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const REFUSALS = {
    not_confirmed: { status: 409, error: 'Tempahan ini belum disahkan.' },
    already_paid: { status: 409, error: 'Baki tempahan ini telah dibayar.' },
    too_early: { status: 403, error: 'Pembayaran baki dibuka pada hari daftar masuk.' },
    too_late: { status: 403, error: 'Tempoh pembayaran baki telah tamat. Sila hubungi kami di WhatsApp.' },
} as const;

// Starts (or resumes) the online balance payment. The unguessable booking id is the
// access token, as on the status page; the amount is always computed on the server.
export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null);
        const id = body?.id;
        if (typeof id !== 'string' || !UUID_PATTERN.test(id)) {
            return NextResponse.json({ error: 'Invalid booking id' }, { status: 400 });
        }

        const { data, error } = await getSupabase().from('bookings').select('*').eq('id', id).maybeSingle();
        if (error) throw error;
        if (!data) return NextResponse.json({ error: 'Tempahan tidak dijumpai.' }, { status: 404 });

        const result = await startBalancePayment(data as Booking);
        if (!result.ok) {
            const refusal = REFUSALS[result.reason];
            return NextResponse.json({ error: refusal.error }, { status: refusal.status });
        }
        return NextResponse.json({ paymentUrl: result.checkoutUrl });
    } catch (error) {
        console.error('Error starting balance payment:', error);
        return NextResponse.json({ error: 'Gagal memulakan pembayaran baki. Sila cuba lagi.' }, { status: 500 });
    }
}
