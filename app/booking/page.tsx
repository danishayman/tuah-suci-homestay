"use client";

import { useState, useEffect, useRef, type FormEvent } from 'react';
import { format, differenceInCalendarDays, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, isBefore, isAfter, startOfDay, addDays } from 'date-fns';
import { ms } from 'date-fns/locale';
import { HOLD_MINUTES } from '@/app/lib/hold';
import HoldNotice from '@/app/components/HoldNotice';
import Link from 'next/link';
import { ArrowRightIcon } from '@/app/components/icons';
import { depositFor, PRICE_PER_NIGHT_CENTS } from '@/app/lib/pricing';

const PRICE_PER_NIGHT = PRICE_PER_NIGHT_CENTS / 100;
// Mirrors MAX_NIGHTS in app/lib/bookings.ts and the guest limit in the create-booking route,
// so guests hear about a limit while choosing dates rather than after they press Pay.
const MAX_NIGHTS = 30;
const MAX_GUESTS = 12;

const TAKEN_MESSAGE = 'Alamak, tarikh ni dah ada orang book. Cuba pilih tarikh lain ya.';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type CalendarEvent = {
    start: Date;
    end: Date;
    summary: string;
};

interface GoogleCalendarEvent {
    summary: string;
    start: { dateTime?: string; date?: string; };
    end: { dateTime?: string; date?: string; };
}

type BookedRange = {
    checkIn: string;
    checkOut: string;
};

type GuestField = 'name' | 'phone' | 'email' | 'ic';

const FIELD_IDS: Record<GuestField, string> = {
    name: 'guest-name',
    phone: 'guest-phone',
    email: 'guest-email',
    ic: 'guest-ic',
};

// Steps for the booking wizard
const STEPS = [
    { number: 1, label: 'Pilih Tarikh' },
    { number: 2, label: 'Info Tetamu' },
    { number: 3, label: 'Semak & Bayar' },
];

async function fetchJson(url: string) {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error(`${url} responded ${response.status}`);
    return response.json();
}

function validateGuest(values: Record<GuestField, string>): Partial<Record<GuestField, string>> {
    const errors: Partial<Record<GuestField, string>> = {};
    const phoneDigits = values.phone.replace(/\D/g, '');

    if (!values.name.trim()) errors.name = 'Isi nama penuh dulu ya.';

    if (!values.phone.trim()) errors.phone = 'Isi nombor telefon dulu ya.';
    else if (phoneDigits.length < 9 || phoneDigits.length > 15) errors.phone = 'Nombor telefon ni tak cukup. Contoh: 012-3456789.';

    if (!values.email.trim()) errors.email = 'Isi email dulu ya.';
    else if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = 'Email ni macam tak lengkap. Contoh: nama@email.com.';

    if (!values.ic.trim()) errors.ic = 'Isi nombor IC dulu ya.';

    return errors;
}

const inputBase = 'w-full px-4 py-3 rounded-lg border-2 focus:ring-2 outline-none transition-all font-montserrat text-ink';
const inputClass = (invalid: boolean) => `${inputBase} ${invalid
    ? 'border-danger focus:border-danger focus:ring-danger/20'
    : 'border-field focus:border-brand focus:ring-brand/20'}`;

export default function BookingPage() {
    const [currentStep, setCurrentStep] = useState(1);
    const stepHeadingRef = useRef<HTMLHeadingElement>(null);
    const hasChangedStep = useRef(false);

    // Calendar state
    const [currentDate, setCurrentDate] = useState(new Date());
    const [events, setEvents] = useState<CalendarEvent[]>([]);
    const [calendarLoading, setCalendarLoading] = useState(true);
    const [calendarError, setCalendarError] = useState(false);
    const [calendarAttempt, setCalendarAttempt] = useState(0);
    useEffect(() => {
        const refresh = () => setCalendarAttempt(n => n + 1);
        window.addEventListener('tuah:hold-ended', refresh);
        return () => window.removeEventListener('tuah:hold-ended', refresh);
    }, []);

    const [bookedRanges, setBookedRanges] = useState<BookedRange[]>([]);

    // Date selection
    const [selectedCheckIn, setSelectedCheckIn] = useState<Date | null>(null);
    const [selectedCheckOut, setSelectedCheckOut] = useState<Date | null>(null);

    // Guest details
    const [guestName, setGuestName] = useState('');
    const [guestPhone, setGuestPhone] = useState('');
    const [guestEmail, setGuestEmail] = useState('');
    const [guestIc, setGuestIc] = useState('');
    const [guestCount, setGuestCount] = useState(1);
    const [touched, setTouched] = useState<Record<GuestField, boolean>>({ name: false, phone: false, email: false, ic: false });

    // State
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
    const [checkingAvailability, setCheckingAvailability] = useState(false);
    const [availabilityFailed, setAvailabilityFailed] = useState(false);
    const [availabilityAttempt, setAvailabilityAttempt] = useState(0);

    // Calculated values
    const totalNights = selectedCheckIn && selectedCheckOut
        ? differenceInCalendarDays(selectedCheckOut, selectedCheckIn)
        : 0;
    const totalAmount = totalNights * PRICE_PER_NIGHT;
    // Shown to the guest only; the server computes the amount it charges with the same rule.
    const depositAmount = depositFor(totalNights, totalAmount * 100) / 100;
    const balanceAmount = totalAmount - depositAmount;

    // Month navigation
    const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));
    const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));

    // Dates picked in the homepage booking box arrive as ?checkIn=yyyy-MM-dd&checkOut=yyyy-MM-dd.
    // Read once on mount (the URL is only known in the browser); the availability check below still confirms them.
    /* eslint-disable react-hooks/set-state-in-effect -- one-time sync from the URL, not derived state */
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const toLocalDate = (value: string | null) => {
            if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
            const [y, m, d] = value.split('-').map(Number);
            const date = new Date(y, m - 1, d);
            return Number.isNaN(date.getTime()) ? null : date;
        };
        const checkIn = toLocalDate(params.get('checkIn'));
        const checkOut = toLocalDate(params.get('checkOut'));
        if (!checkIn || isBefore(checkIn, startOfDay(new Date()))) return;
        setSelectedCheckIn(checkIn);
        setCurrentDate(checkIn);
        if (checkOut && isAfter(checkOut, checkIn)) setSelectedCheckOut(checkOut);
    }, []);
    /* eslint-enable react-hooks/set-state-in-effect */

    // Move focus to the new step's heading so keyboard and screen reader users land on it.
    useEffect(() => {
        if (!hasChangedStep.current) {
            hasChangedStep.current = true;
            return;
        }
        window.scrollTo({ top: 0, behavior: 'instant' });
        stepHeadingRef.current?.focus({ preventScroll: true });
    }, [currentStep]);

    // Fetch the month's blocked dates from Google Calendar and from bookings.
    useEffect(() => {
        let cancelled = false;
        const monthStart = startOfMonth(currentDate);
        const monthEnd = endOfMonth(currentDate);

        async function loadMonth() {
            setCalendarLoading(true);
            setCalendarError(false);
            const [eventsResult, rangesResult] = await Promise.allSettled([
                fetchJson(`/api/calendar-events?timeMin=${monthStart.toISOString()}&timeMax=${monthEnd.toISOString()}`),
                // checkOut is exclusive, so ask through the day after the month ends.
                fetchJson(`/api/check-availability?checkIn=${format(monthStart, 'yyyy-MM-dd')}&checkOut=${format(addDays(monthEnd, 1), 'yyyy-MM-dd')}`),
            ]);
            if (cancelled) return;

            if (eventsResult.status === 'fulfilled') {
                setEvents((eventsResult.value.events ?? [])
                    .filter((event: GoogleCalendarEvent) => event.summary)
                    .map((event: GoogleCalendarEvent) => ({
                        start: new Date(event.start.dateTime || event.start.date || ''),
                        end: new Date(event.end.dateTime || event.end.date || ''),
                        summary: event.summary
                    })));
            } else {
                console.error('Error fetching calendar events:', eventsResult.reason);
            }

            if (rangesResult.status === 'fulfilled') {
                setBookedRanges(rangesResult.value.conflictingBookings ?? []);
            } else {
                console.error('Error fetching booked ranges:', rangesResult.reason);
            }

            setCalendarError(eventsResult.status === 'rejected' || rangesResult.status === 'rejected');
            setCalendarLoading(false);
        }

        loadMonth();
        return () => { cancelled = true; };
    }, [currentDate, calendarAttempt]);

    // Check availability when dates change. A slower, older response never overwrites a newer one.
    useEffect(() => {
        let cancelled = false;

        async function checkAvailability() {
            setIsAvailable(null);
            setAvailabilityFailed(false);
            if (!selectedCheckIn || !selectedCheckOut) return;

            if (differenceInCalendarDays(selectedCheckOut, selectedCheckIn) > MAX_NIGHTS) {
                setError(`Paling lama boleh book ${MAX_NIGHTS} malam je. Pilih tarikh check-out yang lebih awal.`);
                return;
            }

            setCheckingAvailability(true);
            setError(null);
            try {
                const data = await fetchJson(
                    `/api/check-availability?checkIn=${format(selectedCheckIn, 'yyyy-MM-dd')}&checkOut=${format(selectedCheckOut, 'yyyy-MM-dd')}`
                );
                if (cancelled) return;
                setIsAvailable(data.available === true);
                if (data.available !== true) setError(TAKEN_MESSAGE);
            } catch {
                if (cancelled) return;
                setAvailabilityFailed(true);
                setError('Tak dapat check tarikh kosong sekarang. Cek internet dan cuba lagi.');
            } finally {
                if (!cancelled) setCheckingAvailability(false);
            }
        }

        checkAvailability();
        return () => { cancelled = true; };
    }, [selectedCheckIn, selectedCheckOut, availabilityAttempt]);

    // Calendar setup
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const calendarStartDate = new Date(monthStart);
    calendarStartDate.setDate(monthStart.getDate() - monthStart.getDay());
    const calendarEndDate = new Date(monthEnd);
    calendarEndDate.setDate(monthEnd.getDate() + (6 - monthEnd.getDay()));
    const calendarDays = eachDayOfInterval({ start: calendarStartDate, end: calendarEndDate });

    // Check if a date is booked
    const isDateBookedFromCalendar = (date: Date) => {
        return events.some(event => {
            if (!event.summary) return false;
            const isRelevantEvent = event.summary.toUpperCase().includes('BOOKED') || event.summary.toUpperCase().includes('TEMPAHAN');
            if (isRelevantEvent) {
                const checkDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
                const eventStartDate = new Date(event.start.getFullYear(), event.start.getMonth(), event.start.getDate());
                const eventEndDate = new Date(event.end.getFullYear(), event.end.getMonth(), event.end.getDate());
                return checkDate >= eventStartDate && checkDate < eventEndDate;
            }
            return false;
        });
    };

    const isDateBookedFromSupabase = (date: Date) => {
        const checkDate = format(date, 'yyyy-MM-dd');
        return bookedRanges.some(range => checkDate >= range.checkIn && checkDate < range.checkOut);
    };

    const isDateBooked = (date: Date) => isDateBookedFromCalendar(date) || isDateBookedFromSupabase(date);

    const isInSelectedRange = (date: Date) => {
        if (!selectedCheckIn || !selectedCheckOut) return false;
        return isAfter(date, selectedCheckIn) && isBefore(date, selectedCheckOut);
    };

    const wouldCrossBookedDate = (start: Date, end: Date) => {
        const days = eachDayOfInterval({ start, end });
        for (let i = 0; i < days.length - 1; i++) {
            if (isDateBooked(days[i])) return true;
        }
        return false;
    };

    // A booked night is still a valid departure day for the preceding stay.
    const canDepart = (day: Date) => selectedCheckIn && !selectedCheckOut
        && isAfter(day, selectedCheckIn) && differenceInCalendarDays(day, selectedCheckIn) <= MAX_NIGHTS
        && !wouldCrossBookedDate(selectedCheckIn, day);

    const handleDateClick = (day: Date) => {
        const today = startOfDay(new Date());
        if (isBefore(day, today) || (isDateBooked(day) && !canDepart(day)) || !isSameMonth(day, currentDate)) return;

        if (!selectedCheckIn || (selectedCheckIn && selectedCheckOut)) {
            setSelectedCheckIn(day);
            setSelectedCheckOut(null);
            setError(null);
        } else {
            if (isBefore(day, selectedCheckIn) || isSameDay(day, selectedCheckIn)) {
                setSelectedCheckIn(day);
                setSelectedCheckOut(null);
                setError(null);
            } else {
                if (wouldCrossBookedDate(selectedCheckIn, day)) {
                    setSelectedCheckIn(day);
                    setSelectedCheckOut(null);
                    setError(`Tarikh tu terkena hari yang dah ada orang book, jadi ${format(day, 'd MMMM', { locale: ms })} sekarang jadi tarikh check-in. Pilih tarikh check-out pula.`);
                    return;
                }
                setSelectedCheckOut(day);
            }
        }
    };

    // Guest details validation
    const fieldErrors = validateGuest({ name: guestName, phone: guestPhone, email: guestEmail, ic: guestIc });
    const showError = (field: GuestField) => touched[field] && fieldErrors[field];
    const markTouched = (field: GuestField) => setTouched(prev => ({ ...prev, [field]: true }));

    const handleGuestSubmit = (e: FormEvent) => {
        e.preventDefault();
        const firstInvalid = (Object.keys(FIELD_IDS) as GuestField[]).find(field => fieldErrors[field]);
        if (firstInvalid) {
            setTouched({ name: true, phone: true, email: true, ic: true });
            document.getElementById(FIELD_IDS[firstInvalid])?.focus();
            return;
        }
        setError(null);
        setCurrentStep(3);
    };

    // Form submission
    const handleSubmit = async () => {
        if (!selectedCheckIn || !selectedCheckOut || !isAvailable || isSubmitting) return;
        setIsSubmitting(true);
        setError(null);

        let response: Response;
        try {
            response = await fetch('/api/create-booking', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    guestName: guestName.trim(),
                    guestPhone: guestPhone.trim(),
                    guestEmail: guestEmail.trim(),
                    guestIc: guestIc.trim(),
                    guestCount,
                    checkIn: format(selectedCheckIn, 'yyyy-MM-dd'),
                    checkOut: format(selectedCheckOut, 'yyyy-MM-dd'),
                }),
            });
        } catch {
            setError('Internet terputus. Cek line dan tekan Bayar Deposit sekali lagi.');
            setIsSubmitting(false);
            return;
        }

        let data: { paymentUrl?: string; error?: string } = {};
        try {
            data = await response.json();
        } catch {
            // A non-JSON reply is handled below as a failed request.
        }

        if (response.status === 409) {
            // Someone else took the dates while this guest was filling in the form.
            setIsAvailable(false);
            setError(data.error || TAKEN_MESSAGE);
            setCalendarAttempt(attempt => attempt + 1);
            setCurrentStep(1);
            setIsSubmitting(false);
            return;
        }

        if (!response.ok || !data.paymentUrl) {
            // 4xx messages name a fixable problem; a server failure gets a recovery path instead.
            const serverFailed = response.status >= 500 || response.ok;
            setError(!serverFailed && data.error
                ? data.error
                : 'Payment tak dapat start, tapi jangan risau, takde duit ditolak. Cuba lagi, atau WhatsApp kami di +60 17-524 0056.');
            setIsSubmitting(false);
            return;
        }

        window.location.href = data.paymentUrl;
    };

    const weekDays = ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'];

    const canProceedStep1 = Boolean(selectedCheckIn && selectedCheckOut && isAvailable && !checkingAvailability);
    const step1Hint = !selectedCheckIn
        ? 'Pilih tarikh check-in dulu.'
        : !selectedCheckOut
            ? 'Pilih tarikh check-out pula.'
            : checkingAvailability
                ? 'Tengah check tarikh…'
                : null;

    const handleDateInput = (value: string, which: 'in' | 'out') => {
        if (!value) {
            if (which === 'in') setSelectedCheckIn(null);
            else setSelectedCheckOut(null);
            return;
        }
        const date = new Date(value + 'T00:00:00');
        if (isNaN(date.getTime())) return;
        if (which === 'in') {
            setSelectedCheckIn(date);
            if (selectedCheckOut && date >= selectedCheckOut) setSelectedCheckOut(null);
        } else {
            setSelectedCheckOut(date);
        }
    };

    const errorBox = error && (
        <div role="alert" className="mt-3 bg-booked-soft border border-danger/30 text-danger px-4 py-3 rounded-lg text-sm font-montserrat flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            {availabilityFailed && (
                <button
                    type="button"
                    onClick={() => setAvailabilityAttempt(attempt => attempt + 1)}
                    className="font-semibold underline underline-offset-2 hover:text-danger cursor-pointer"
                >
                    Cuba lagi
                </button>
            )}
        </div>
    );

    return (
        <div className="min-h-screen bg-cream">
            {/* Header */}
            <header className="bg-white">
                <div className="max-w-4xl mx-auto px-4 sm:px-8 pt-4 pb-6">
                    <div className="flex items-center justify-between mb-6">
                        <Link href="/" className="flex items-center -ml-2 px-2 py-2 rounded-lg text-ink-muted hover:text-brand hover:bg-wall transition-colors text-sm font-semibold">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                            </svg>
                            Kembali
                        </Link>
                        <p className="font-playfair text-xl font-extrabold text-brand">Tuah Suci Homestay</p>
                    </div>

                    {/* Step Indicator */}
                    {/* Three equal columns so the indicator fits any width; labels may wrap on narrow phones. */}
                    <ol className="grid grid-cols-3 max-w-md mx-auto" aria-label="Langkah booking">
                        {STEPS.map((step, index) => (
                            <li key={step.number} className="relative flex flex-col items-center text-center px-1" aria-current={currentStep === step.number ? 'step' : undefined}>
                                {index < STEPS.length - 1 && (
                                    // Runs from this circle's right edge to the next circle's left edge.
                                    <div aria-hidden="true" className={`
                    absolute top-5 left-[calc(50%+1.75rem)] right-[calc(-50%+1.75rem)] h-0.5 transition-all duration-300
                    ${currentStep > step.number ? 'bg-brand' : 'bg-line'}
                  `} />
                                )}
                                <div aria-hidden="true" className={`
                    w-10 h-10 rounded-full flex items-center justify-center font-montserrat font-bold text-sm
                    transition-all duration-300
                    ${currentStep >= step.number
                                        ? 'bg-brand border-2 border-brand text-white'
                                        : 'border-2 border-line bg-white text-ink-faint'
                                    }
                  `}>
                                    {currentStep > step.number ? (
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                        </svg>
                                    ) : step.number}
                                </div>
                                <span className={`
                    mt-2 text-xs font-montserrat font-medium leading-snug text-balance
                    ${currentStep >= step.number ? 'text-ink font-bold' : 'text-ink-faint'}
                  `}>
                                    <span className="sr-only">Langkah {step.number}: </span>
                                    {step.label}
                                    {currentStep > step.number && <span className="sr-only"> (selesai)</span>}
                                </span>
                            </li>
                        ))}
                    </ol>
                </div>
                <div className="porch-tiles" aria-hidden="true" />
            </header>

            {/* Content */}
            <main className="max-w-4xl mx-auto px-4 sm:px-8 py-8">
                <HoldNotice />

                {/* === STEP 1: Select Dates === */}
                {currentStep === 1 && (
                    <div className="animate-fadeIn">
                        <div className="text-center mb-8">
                            <h1 ref={stepHeadingRef} tabIndex={-1} className="text-3xl md:text-4xl font-playfair font-extrabold text-ink outline-none">Pilih Tarikh</h1>
                            <p className="text-ink-muted font-montserrat mt-2">Pilih tarikh check-in dan check-out</p>
                            <p className="text-brand font-montserrat font-semibold mt-1">RM350 semalam</p>
                        </div>

                        {/* Date inputs for manual entry */}
                        <div className="bg-white rounded-2xl border border-line shadow-[0_14px_40px_-28px_rgba(34,41,46,0.5)] p-6 mb-6">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="check-in" className="block text-sm font-semibold text-ink font-montserrat mb-2">Check-in</label>
                                    <input
                                        id="check-in"
                                        type="date"
                                        value={selectedCheckIn ? format(selectedCheckIn, 'yyyy-MM-dd') : ''}
                                        min={format(new Date(), 'yyyy-MM-dd')}
                                        onChange={(e) => handleDateInput(e.target.value, 'in')}
                                        className={inputClass(false)}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="check-out" className="block text-sm font-semibold text-ink font-montserrat mb-2">Check-out</label>
                                    <input
                                        id="check-out"
                                        type="date"
                                        value={selectedCheckOut ? format(selectedCheckOut, 'yyyy-MM-dd') : ''}
                                        min={format(selectedCheckIn ? addDays(selectedCheckIn, 1) : new Date(), 'yyyy-MM-dd')}
                                        max={selectedCheckIn ? format(addDays(selectedCheckIn, MAX_NIGHTS), 'yyyy-MM-dd') : undefined}
                                        onChange={(e) => handleDateInput(e.target.value, 'out')}
                                        className={inputClass(false)}
                                    />
                                </div>
                            </div>

                            {/* Price summary */}
                            {totalNights > 0 && (
                                <div className="mt-4 pt-4 border-t border-line flex flex-wrap justify-between items-center gap-2">
                                    <span className="text-ink-muted font-montserrat">{totalNights} malam × RM{PRICE_PER_NIGHT}</span>
                                    <span className="text-2xl font-playfair font-bold text-ink">RM{totalAmount.toLocaleString('ms-MY')}</span>
                                    <span className="w-full text-sm text-ink-muted font-montserrat">
                                        Bayar deposit RM{depositAmount} je sekarang, baki RM{balanceAmount.toLocaleString('ms-MY')} bayar masa check-in.
                                    </span>
                                </div>
                            )}

                            <div aria-live="polite">
                                {checkingAvailability && (
                                    <div className="mt-3 flex items-center text-sm text-brand font-montserrat">
                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-brand mr-2" aria-hidden="true"></div>
                                        Tengah check tarikh…
                                    </div>
                                )}
                            </div>

                            {errorBox}
                        </div>

                        {/* Calendar */}
                        <div className="bg-white rounded-2xl border border-line shadow-[0_14px_40px_-28px_rgba(34,41,46,0.5)] overflow-hidden">
                            <div className="bg-brand text-white p-4 flex justify-between items-center">
                                <button type="button" onClick={prevMonth} className="p-3 -m-1 rounded-full hover:bg-white/20 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" aria-label="Bulan sebelumnya">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                    </svg>
                                </button>
                                <h2 className="font-montserrat font-semibold text-lg capitalize" aria-live="polite">{format(currentDate, 'MMMM yyyy', { locale: ms })}</h2>
                                <button type="button" onClick={nextMonth} className="p-3 -m-1 rounded-full hover:bg-white/20 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" aria-label="Bulan seterusnya">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                    </svg>
                                </button>
                            </div>

                            {calendarError && !calendarLoading && (
                                <div role="status" className="bg-warning/10 border-b border-warning/30 text-ink px-4 py-3 text-sm font-montserrat flex flex-wrap items-center justify-between gap-3">
                                    <span>Ada tarikh yang dah di-book tak dapat load. Jangan risau, tarikh yang dipilih tetap akan dicek sebelum bayar.</span>
                                    <button
                                        type="button"
                                        onClick={() => setCalendarAttempt(attempt => attempt + 1)}
                                        className="font-semibold underline underline-offset-2 hover:text-ink cursor-pointer"
                                    >
                                        Cuba lagi
                                    </button>
                                </div>
                            )}

                            <div className="p-4">
                                {calendarLoading ? (
                                    <div className="flex justify-center items-center py-20" role="status">
                                        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-t-2 border-brand" aria-hidden="true"></div>
                                        <span className="sr-only">Memuatkan kalendar…</span>
                                    </div>
                                ) : (
                                    <>
                                        <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2" aria-hidden="true">
                                            {weekDays.map(day => (
                                                <div key={day} className="text-center font-montserrat font-semibold text-ink-muted py-2 text-xs sm:text-sm">{day}</div>
                                            ))}
                                        </div>
                                        <div className="grid grid-cols-7 gap-1 sm:gap-2" role="group" aria-label={`Tarikh ${format(currentDate, 'MMMM yyyy', { locale: ms })}`}>
                                            {calendarDays.map(day => {
                                                const isCurrentMonth = isSameMonth(day, currentDate);
                                                if (!isCurrentMonth) {
                                                    return (
                                                        <div key={day.toString()} aria-hidden="true" />
                                                    );
                                                }

                                                const booked = isDateBooked(day) && !canDepart(day);
                                                const isToday = isSameDay(day, new Date());
                                                const isPast = isBefore(startOfDay(day), startOfDay(new Date()));
                                                const isCheckIn = Boolean(selectedCheckIn && isSameDay(day, selectedCheckIn));
                                                const isCheckOut = Boolean(selectedCheckOut && isSameDay(day, selectedCheckOut));
                                                const inRange = isInSelectedRange(day);
                                                const isClickable = !booked && !isPast;
                                                // A booked night inside the chosen stay (typed into the date boxes).
                                                // The check-out day is not a night, so a booked check-out day is fine.
                                                const bookedNight = booked && !isPast && (isCheckIn || inRange);

                                                const stateLabel = bookedNight ? `${isCheckIn ? 'tarikh check-in' : 'dalam tarikh pilihan'}, tapi dah ada orang book`
                                                    : isCheckIn ? 'tarikh check-in'
                                                        : isCheckOut ? 'tarikh check-out'
                                                            : inRange ? 'dalam tarikh pilihan'
                                                                : isPast ? 'dah lepas'
                                                                    : booked ? 'dah ada orang book'
                                                                        : 'kosong';

                                                return (
                                                    <button
                                                        type="button"
                                                        key={day.toString()}
                                                        onClick={() => handleDateClick(day)}
                                                        disabled={!isClickable}
                                                        aria-pressed={isCheckIn || isCheckOut}
                                                        aria-current={isToday ? 'date' : undefined}
                                                        aria-label={`${format(day, 'EEEE, d MMMM yyyy', { locale: ms })}, ${stateLabel}`}
                                                        className={`
                              relative p-2 sm:p-3 text-center rounded-lg border-[1.5px] border-transparent font-montserrat text-sm tabular-nums
                              transition-all duration-200
                              focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink
                              disabled:cursor-default
                              ${isPast ? 'text-ink-faint' : ''}
                              ${booked && !isPast && !isCheckOut ? 'bg-[#E9EDEF] text-ink-faint line-through' : ''}
                              ${bookedNight ? 'ring-2 ring-booked font-bold' : ''}
                              ${!booked && !isPast && !isCheckIn && !isCheckOut && !inRange ? 'bg-white !border-line text-ink font-semibold hover:!border-brand cursor-pointer' : ''}
                              ${isCheckIn && !bookedNight ? 'bg-brand text-white font-bold' : ''}
                              ${isCheckOut ? 'bg-ink text-white font-bold' : ''}
                              ${inRange && !bookedNight ? 'bg-brand text-white font-bold' : ''}
                              
                              
                            `}
                                                    >
                                                        {format(day, 'd')}
                                                        {isToday && !isCheckIn && !isCheckOut && (
                                                            <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-ink" aria-hidden="true" />
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </>
                                )}
                            </div>

                            <div className="border-t border-line p-3 bg-cream">
                                <div className="flex flex-wrap justify-center gap-4 text-xs font-montserrat text-ink">
                                    <div className="flex items-center"><div className="w-3 h-3 bg-white border-[1.5px] border-field rounded-[3px] mr-1.5" aria-hidden="true"></div>Kosong</div>
                                    <div className="flex items-center"><span className="mr-1.5 h-3 w-3 rounded-[3px] bg-[#E9EDEF]" aria-hidden="true"></span>Booked</div>
                                    <div className="flex items-center"><div className="w-3 h-3 bg-brand rounded mr-1.5" aria-hidden="true"></div>Dipilih</div>
                                </div>
                            </div>
                        </div>

                        {/* Next Button */}
                        <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end sm:gap-6">
                            <p className="text-sm text-ink-muted font-montserrat text-center sm:text-right" aria-live="polite">{step1Hint}</p>
                            <button
                                type="button"
                                onClick={() => canProceedStep1 && setCurrentStep(2)}
                                disabled={!canProceedStep1}
                                className={`
                  px-8 py-3.5 rounded-lg font-montserrat font-bold tracking-wide text-center transition-all duration-200
                  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink
                  ${canProceedStep1
                                        ? 'bg-gold text-ink hover:bg-gold-hover shadow-[0_8px_18px_-10px_rgba(134,96,28,0.8)] motion-safe:active:scale-[0.98] cursor-pointer'
                                        : 'bg-line text-ink-faint cursor-not-allowed'
                                    }
                `}
                            >
                                <span className="inline-flex items-center gap-2">Seterusnya <ArrowRightIcon className="h-5 w-5" /></span>
                            </button>
                        </div>
                    </div>
                )}

                {/* === STEP 2: Guest Details === */}
                {currentStep === 2 && (
                    <div className="animate-fadeIn">
                        <div className="text-center mb-8">
                            <h1 ref={stepHeadingRef} tabIndex={-1} className="text-3xl md:text-4xl font-playfair font-extrabold text-ink outline-none">Info Tetamu</h1>
                            <p className="text-ink-muted font-montserrat mt-2">Isi sikit info untuk booking ni</p>
                        </div>

                        {/* Booking summary mini card */}
                        <div className="bg-white rounded-2xl border border-line p-4 mb-6 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-6 font-montserrat text-sm">
                                <div>
                                    <span className="text-ink-muted block text-xs">Check-in</span>
                                    <span className="font-semibold text-ink">{selectedCheckIn ? format(selectedCheckIn, 'd MMM yyyy', { locale: ms }) : '-'}</span>
                                </div>
                                <svg className="w-4 h-4 text-ink/30" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                                </svg>
                                <div>
                                    <span className="text-ink-muted block text-xs">Check-out</span>
                                    <span className="font-semibold text-ink">{selectedCheckOut ? format(selectedCheckOut, 'd MMM yyyy', { locale: ms }) : '-'}</span>
                                </div>
                            </div>
                            <div className="font-playfair font-bold text-xl text-ink">
                                {totalNights} malam • RM{totalAmount.toLocaleString('ms-MY')}
                            </div>
                        </div>

                        {/* Form */}
                        <form id="guest-form" noValidate onSubmit={handleGuestSubmit}>
                            <div className="bg-white rounded-2xl border border-line shadow-[0_14px_40px_-28px_rgba(34,41,46,0.5)] p-6 space-y-5">
                                {error && (
                                    <div role="alert" className="bg-booked-soft border border-danger/30 text-danger px-4 py-3 rounded-lg text-sm font-montserrat">{error}</div>
                                )}

                                <div>
                                    <label htmlFor={FIELD_IDS.name} className="block text-sm font-semibold text-ink font-montserrat mb-1.5">Nama Penuh</label>
                                    <input
                                        id={FIELD_IDS.name} name="name" type="text" autoComplete="name" maxLength={100}
                                        value={guestName} onChange={(e) => setGuestName(e.target.value)} onBlur={() => markTouched('name')}
                                        required aria-invalid={Boolean(showError('name'))} aria-describedby={showError('name') ? `${FIELD_IDS.name}-error` : undefined}
                                        placeholder="Nama seperti dalam IC"
                                        className={inputClass(Boolean(showError('name')))}
                                    />
                                    {showError('name') && <p id={`${FIELD_IDS.name}-error`} className="mt-1.5 text-sm text-danger font-montserrat">{fieldErrors.name}</p>}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div>
                                        <label htmlFor={FIELD_IDS.phone} className="block text-sm font-semibold text-ink font-montserrat mb-1.5">No. Telefon</label>
                                        <input
                                            id={FIELD_IDS.phone} name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={20}
                                            value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} onBlur={() => markTouched('phone')}
                                            required aria-invalid={Boolean(showError('phone'))} aria-describedby={showError('phone') ? `${FIELD_IDS.phone}-error` : undefined}
                                            placeholder="012-3456789"
                                            className={inputClass(Boolean(showError('phone')))}
                                        />
                                        {showError('phone') && <p id={`${FIELD_IDS.phone}-error`} className="mt-1.5 text-sm text-danger font-montserrat">{fieldErrors.phone}</p>}
                                    </div>
                                    <div>
                                        <label htmlFor={FIELD_IDS.email} className="block text-sm font-semibold text-ink font-montserrat mb-1.5">Email</label>
                                        <input
                                            id={FIELD_IDS.email} name="email" type="email" autoComplete="email" inputMode="email" maxLength={254}
                                            value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} onBlur={() => markTouched('email')}
                                            required aria-invalid={Boolean(showError('email'))} aria-describedby={showError('email') ? `${FIELD_IDS.email}-error` : undefined}
                                            placeholder="contoh@email.com"
                                            className={inputClass(Boolean(showError('email')))}
                                        />
                                        {showError('email') && <p id={`${FIELD_IDS.email}-error`} className="mt-1.5 text-sm text-danger font-montserrat">{fieldErrors.email}</p>}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div>
                                        <label htmlFor={FIELD_IDS.ic} className="block text-sm font-semibold text-ink font-montserrat mb-1.5">No. IC</label>
                                        <input
                                            id={FIELD_IDS.ic} name="ic" type="text" autoComplete="off" maxLength={20}
                                            value={guestIc} onChange={(e) => setGuestIc(e.target.value)} onBlur={() => markTouched('ic')}
                                            required aria-invalid={Boolean(showError('ic'))} aria-describedby={showError('ic') ? `${FIELD_IDS.ic}-error` : undefined}
                                            placeholder="000000-00-0000"
                                            className={inputClass(Boolean(showError('ic')))}
                                        />
                                        {showError('ic') && <p id={`${FIELD_IDS.ic}-error`} className="mt-1.5 text-sm text-danger font-montserrat">{fieldErrors.ic}</p>}
                                    </div>
                                    <div>
                                        <label htmlFor="guest-count" className="block text-sm font-semibold text-ink font-montserrat mb-1.5">Berapa Orang</label>
                                        <select
                                            id="guest-count" name="guestCount"
                                            value={guestCount} onChange={(e) => setGuestCount(parseInt(e.target.value))}
                                            className={inputClass(false)}
                                        >
                                            {Array.from({ length: MAX_GUESTS }, (_, i) => i + 1).map(n => (
                                                <option key={n} value={n}>{n} orang</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* Navigation */}
                            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between sm:gap-4">
                                <button
                                    type="button"
                                    onClick={() => setCurrentStep(1)}
                                    className="px-6 py-3 rounded-lg font-montserrat font-semibold text-center text-ink bg-white border-2 border-line hover:border-brand transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                                >
                                    <span className="inline-flex items-center gap-2"><ArrowRightIcon className="h-5 w-5 rotate-180" /> Kembali</span>
                                </button>
                                <button
                                    type="submit"
                                    className="px-8 py-3.5 rounded-lg font-montserrat font-bold tracking-wide text-center transition-all duration-200 bg-gold text-ink hover:bg-gold-hover shadow-[0_8px_18px_-10px_rgba(134,96,28,0.8)] motion-safe:active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                                >
                                    <span className="inline-flex items-center gap-2">Seterusnya <ArrowRightIcon className="h-5 w-5" /></span>
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* === STEP 3: Confirmation === */}
                {currentStep === 3 && (
                    <div className="animate-fadeIn">
                        <div className="text-center mb-8">
                            <h1 ref={stepHeadingRef} tabIndex={-1} className="text-3xl md:text-4xl font-playfair font-extrabold text-ink outline-none">Semak Booking</h1>
                            <p className="text-ink-muted font-montserrat mt-2">Cek semua betul dulu sebelum bayar</p>
                        </div>

                        <div className="bg-white rounded-2xl border border-line shadow-[0_14px_40px_-28px_rgba(34,41,46,0.5)] overflow-hidden">
                            {/* Booking Summary */}
                            <div className="bg-wall border-b border-line p-6">
                                <h2 className="font-playfair text-xl font-extrabold text-ink mb-1">Tuah Suci Homestay</h2>
                                <p className="text-ink-muted text-sm">Kampung Teluk Jamat, Pokok Sena, Kedah</p>
                            </div>

                            <div className="p-6 space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-cream rounded-lg p-4">
                                        <span className="text-xs text-ink-muted font-montserrat block mb-1">Check-in</span>
                                        <span className="font-semibold text-ink font-montserrat">{selectedCheckIn ? format(selectedCheckIn, 'd MMM yyyy', { locale: ms }) : '-'}</span>
                                    </div>
                                    <div className="bg-cream rounded-lg p-4">
                                        <span className="text-xs text-ink-muted font-montserrat block mb-1">Check-out</span>
                                        <span className="font-semibold text-ink font-montserrat">{selectedCheckOut ? format(selectedCheckOut, 'd MMM yyyy', { locale: ms }) : '-'}</span>
                                    </div>
                                </div>

                                <dl className="border-t border-line pt-4 space-y-3">
                                    {[
                                        ['Nama', guestName.trim()],
                                        ['No. Telefon', guestPhone.trim()],
                                        ['Email', guestEmail.trim()],
                                        ['No. IC', guestIc.trim()],
                                        ['Tetamu', `${guestCount} orang`],
                                    ].map(([label, value]) => (
                                        <div key={label} className="flex justify-between gap-4 font-montserrat text-sm">
                                            <dt className="text-ink-muted shrink-0">{label}</dt>
                                            <dd className="font-semibold text-ink text-right min-w-0 break-words">{value}</dd>
                                        </div>
                                    ))}
                                </dl>

                                <div className="border-t border-line pt-4">
                                    <div className="flex justify-between font-montserrat text-sm mb-2">
                                        <span className="text-ink-muted">{totalNights} malam × RM{PRICE_PER_NIGHT}</span>
                                        <span className="text-ink">RM{totalAmount.toLocaleString('ms-MY')}</span>
                                    </div>
                                    <div className="flex justify-between font-montserrat text-sm mb-2 pt-2 border-t border-dashed border-line">
                                        <span className="text-ink-muted">Baki, bayar online masa check-in</span>
                                        <span className="text-ink">RM{balanceAmount.toLocaleString('ms-MY')}</span>
                                    </div>
                                    <div className="flex justify-between items-center pt-2 border-t border-dashed border-line">
                                        <span className="font-montserrat font-bold text-ink">Bayar deposit sekarang</span>
                                        <span className="font-playfair font-bold text-3xl text-ink">RM{depositAmount.toLocaleString('ms-MY')}</span>
                                    </div>
                                </div>

                                {error && (
                                    <div role="alert" className="bg-booked-soft border border-danger/30 text-danger px-4 py-3 rounded-lg text-sm font-montserrat">{error}</div>
                                )}

                                {/* Lock notice */}
                                <div className="bg-blue-50 border border-blue-200 px-4 py-3 rounded-lg flex gap-3 items-start">
                                    <svg className="w-5 h-5 shrink-0 text-blue-700 mt-px" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <div className="text-sm text-blue-700 font-montserrat space-y-1">
                                        <p>Tarikh ni kami hold <strong>{HOLD_MINUTES} minit</strong> lepas tekan bayar.</p>
                                        <p>
                                            Deposit RM{depositAmount} <strong>tak boleh refund</strong> kalau cancel.
                                            Baki RM{balanceAmount.toLocaleString('ms-MY')} bayar online masa check-in, sebelum ambil kunci.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Navigation */}
                        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between sm:gap-4">
                            <button
                                type="button"
                                onClick={() => setCurrentStep(2)}
                                disabled={isSubmitting}
                                className="px-6 py-3 rounded-lg font-montserrat font-semibold text-center text-ink bg-white border-2 border-line hover:border-brand transition-all duration-200 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                            >
                                <span className="inline-flex items-center gap-2"><ArrowRightIcon className="h-5 w-5 rotate-180" /> Kembali</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleSubmit}
                                disabled={isSubmitting}
                                aria-busy={isSubmitting}
                                className={`
                  px-8 py-3.5 rounded-lg font-montserrat font-bold tracking-wide text-center transition-all duration-200
                  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink
                  ${isSubmitting
                                        ? 'bg-line cursor-not-allowed text-ink-muted'
                                        : 'bg-gold text-ink hover:bg-gold-hover shadow-[0_8px_18px_-10px_rgba(134,96,28,0.8)] motion-safe:active:scale-[0.98] cursor-pointer'
                                    }
                `}
                            >
                                {isSubmitting ? (
                                    <span className="flex items-center justify-center">
                                        <span className="animate-spin rounded-full h-5 w-5 border-b-2 border-ink mr-2" aria-hidden="true"></span>
                                        Memproses…
                                    </span>
                                ) : (
                                    `Bayar Deposit — RM${depositAmount.toLocaleString('ms-MY')}`
                                )}
                            </button>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
