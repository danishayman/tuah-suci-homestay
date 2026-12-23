// What the admin pages read. SERVER ONLY. Pages must call requireAdmin() first.
import { getSupabase, type Booking } from '../supabase';
import { listCalendarEntries } from '../calendar';
import { todayInMalaysia } from '../pricing';

// Everything but the IC number, which is only sent when someone asks to see it.
const COLUMNS = 'id, guest_name, guest_phone, guest_email, guest_count, check_in, check_out, total_nights, total_amount, '
    + 'deposit_amount, payment_status, balance_status, pending_expires_at, paid_at, balance_paid_at, calendar_event_id, '
    + 'invoice_no, created_at, is_test, source, deposit_method, balance_method, admin_note';

export type AdminBooking = Pick<Booking,
    | 'id' | 'guest_name' | 'guest_phone' | 'guest_email' | 'guest_count' | 'check_in' | 'check_out' | 'total_nights'
    | 'total_amount' | 'deposit_amount' | 'payment_status' | 'balance_status' | 'pending_expires_at' | 'paid_at'
    | 'balance_paid_at' | 'calendar_event_id' | 'invoice_no' | 'created_at' | 'is_test' | 'source' | 'deposit_method'
    | 'balance_method' | 'admin_note'>;

/** An unpaid checkout still holding its dates. */
export const isLiveHold = (booking: Pick<Booking, 'payment_status' | 'pending_expires_at'>) =>
    booking.payment_status === 'pending' && Boolean(booking.pending_expires_at)
    && Date.parse(booking.pending_expires_at!) > Date.now();

export async function loadToday() {
    const today = todayInMalaysia();
    const db = getSupabase();
    const [current, refunds, unpaid] = await Promise.all([
        db.from('bookings').select(COLUMNS).in('payment_status', ['paid', 'pending']).gte('check_out', today).order('check_in').limit(200),
        db.from('bookings').select(COLUMNS).eq('payment_status', 'refund_needed').order('check_in').limit(50),
        // Stays that ended without the balance being recorded.
        db.from('bookings').select(COLUMNS).eq('payment_status', 'paid').eq('balance_status', 'unpaid')
            .eq('is_test', false).lt('check_out', today).order('check_in', { ascending: false }).limit(50),
    ]);
    for (const result of [current, refunds, unpaid]) if (result.error) throw result.error;
    const all = current.data as unknown as AdminBooking[];
    const paid = all.filter((booking) => booking.payment_status === 'paid');
    return {
        today,
        arriving: paid.filter((booking) => booking.check_in === today),
        leaving: paid.filter((booking) => booking.check_out === today),
        staying: paid.filter((booking) => booking.check_in < today && booking.check_out > today),
        upcoming: paid.filter((booking) => booking.check_in > today),
        holds: all.filter(isLiveHold),
        refunds: refunds.data as unknown as AdminBooking[],
        overdue: unpaid.data as unknown as AdminBooking[],
    };
}

export const BOOKING_FILTERS = ['upcoming', 'unpaid', 'past', 'cancelled', 'all'] as const;
export type BookingFilter = (typeof BOOKING_FILTERS)[number];
export const BOOKINGS_PER_PAGE = 30;

export async function listBookings(filter: BookingFilter, search: string, page: number) {
    const today = todayInMalaysia();
    let query = getSupabase().from('bookings').select(COLUMNS, { count: 'exact' });
    if (filter === 'upcoming') query = query.in('payment_status', ['paid', 'pending', 'refund_needed']).gte('check_out', today).order('check_in');
    if (filter === 'unpaid') query = query.eq('payment_status', 'paid').eq('balance_status', 'unpaid').order('check_in');
    if (filter === 'past') query = query.eq('payment_status', 'paid').lt('check_out', today).order('check_in', { ascending: false });
    if (filter === 'cancelled') query = query.in('payment_status', ['cancelled', 'expired', 'refund_needed']).order('check_in', { ascending: false });
    if (filter === 'all') query = query.order('check_in', { ascending: false });
    // Letters, numbers and simple separators only: the text goes into a filter expression.
    const text = search.replace(/[^\p{L}\p{N}\s@+-]/gu, ' ').trim().slice(0, 60);
    if (text) query = query.or(['guest_name', 'guest_phone', 'guest_email', 'invoice_no'].map((column) => `${column}.ilike."%${text}%"`).join(','));
    const from = (page - 1) * BOOKINGS_PER_PAGE;
    const { data, count, error } = await query.order('id').range(from, from + BOOKINGS_PER_PAGE - 1);
    if (error?.code === 'PGRST103') return { bookings: [], total: count ?? 0 }; // past the last page
    if (error) throw error;
    return { bookings: data as unknown as AdminBooking[], total: count ?? 0 };
}

export async function loadBooking(id: string): Promise<{ booking: AdminBooking; hasIc: boolean } | null> {
    const db = getSupabase();
    const [booking, ic] = await Promise.all([
        db.from('bookings').select(COLUMNS).eq('id', id).maybeSingle(),
        db.from('bookings').select('id').eq('id', id).neq('guest_ic', '').maybeSingle(),
    ]);
    if (booking.error) throw booking.error;
    if (ic.error) throw ic.error;
    return booking.data ? { booking: booking.data as unknown as AdminBooking, hasIc: Boolean(ic.data) } : null;
}

export type CalendarEntry = {
    kind: 'booking' | 'hold' | 'closed' | 'calendar';
    id: string;
    title: string;
    checkIn: string;
    checkOut: string;
};

/** Everything that takes nights in [from, to). `calendarFailed` means Google Calendar could not be read. */
export async function loadCalendar(from: string, to: string): Promise<{ entries: CalendarEntry[]; calendarFailed: boolean }> {
    const [bookings, events] = await Promise.all([
        getSupabase().from('bookings').select(COLUMNS).in('payment_status', ['paid', 'pending'])
            .lt('check_in', to).gt('check_out', from).order('check_in'),
        listCalendarEntries(from, to).catch((error) => {
            console.error('Admin calendar: could not read Google Calendar', error);
            return null;
        }),
    ]);
    if (bookings.error) throw bookings.error;
    const rows = (bookings.data as unknown as AdminBooking[]).filter((booking) => booking.payment_status === 'paid' || isLiveHold(booking));
    const own = new Set(rows.flatMap((booking) => [booking.calendar_event_id, booking.id.replace(/-/g, '')]));
    return {
        calendarFailed: events === null,
        entries: [
            ...rows.map((booking) => ({
                kind: booking.payment_status === 'paid' ? 'booking' as const : 'hold' as const,
                id: booking.id, title: booking.guest_name, checkIn: booking.check_in, checkOut: booking.check_out,
            })),
            ...(events ?? []).filter((event) => !own.has(event.id)).map((event) => ({
                kind: event.madeByAdmin ? 'closed' as const : 'calendar' as const,
                id: event.id,
                title: event.madeByAdmin ? event.title.replace(/^BOOKED - /, '') : event.title,
                checkIn: event.checkIn,
                checkOut: event.checkOut,
            })),
        ].sort((a, b) => a.checkIn.localeCompare(b.checkIn)),
    };
}

export type SpecialRateRow = { id: string; label: string; first_night: string; last_night: string; nightly_rate: number };

export async function loadPrices() {
    const db = getSupabase();
    const [settings, rates] = await Promise.all([
        db.from('price_settings').select('nightly_rate').eq('id', 1).single(),
        db.from('special_rates').select('id, label, first_night, last_night, nightly_rate')
            .gte('last_night', todayInMalaysia()).order('first_night'),
    ]);
    if (settings.error) throw settings.error;
    if (rates.error) throw rates.error;
    return { nightlyRate: settings.data.nightly_rate as number, specialRates: rates.data as SpecialRateRow[] };
}

export async function loadActivity(bookingId?: string) {
    let query = getSupabase().from('admin_activity').select('id, email, summary, booking_id, created_at');
    if (bookingId) query = query.eq('booking_id', bookingId);
    const { data, error } = await query.order('id', { ascending: false }).limit(bookingId ? 20 : 100);
    if (error) throw error;
    return data as { id: number; email: string; summary: string; booking_id: string | null; created_at: string }[];
}
