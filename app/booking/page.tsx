"use client";

import { useState, useEffect, useRef, type FormEvent } from 'react';
import { format, differenceInCalendarDays, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, isBefore, isAfter, startOfDay, addDays } from 'date-fns';
import { ms } from 'date-fns/locale';
import Link from 'next/link';
import { depositFor, PRICE_PER_NIGHT_CENTS } from '@/app/lib/pricing';

const PRICE_PER_NIGHT = PRICE_PER_NIGHT_CENTS / 100;
// Mirrors MAX_NIGHTS in app/lib/bookings.ts and the guest limit in the create-booking route,
// so guests hear about a limit while choosing dates rather than after they press Pay.
const MAX_NIGHTS = 30;
const MAX_GUESTS = 12;

const TAKEN_MESSAGE = 'Tarikh yang dipilih sudah ditempah. Sila pilih tarikh lain.';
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
    { number: 2, label: 'Maklumat Tetamu' },
    { number: 3, label: 'Pengesahan' },
];

async function fetchJson(url: string) {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error(`${url} responded ${response.status}`);
    return response.json();
}

function validateGuest(values: Record<GuestField, string>): Partial<Record<GuestField, string>> {
    const errors: Partial<Record<GuestField, string>> = {};
    const phoneDigits = values.phone.replace(/\D/g, '');

    if (!values.name.trim()) errors.name = 'Sila masukkan nama penuh anda.';

    if (!values.phone.trim()) errors.phone = 'Sila masukkan nombor telefon anda.';
    else if (phoneDigits.length < 9 || phoneDigits.length > 15) errors.phone = 'Nombor telefon ini tidak lengkap. Contoh: 012-3456789.';

    if (!values.email.trim()) errors.email = 'Sila masukkan alamat e-mel anda.';
    else if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = 'Alamat e-mel ini tidak lengkap. Contoh: nama@email.com.';

    if (!values.ic.trim()) errors.ic = 'Sila masukkan nombor kad pengenalan anda.';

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
                setError(`Tempahan maksimum ialah ${MAX_NIGHTS} malam. Sila pilih tarikh daftar keluar yang lebih awal.`);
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
                setError('Kami tidak dapat menyemak kekosongan sekarang. Semak sambungan internet anda dan cuba lagi.');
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

    const handleDateClick = (day: Date) => {
        const today = startOfDay(new Date());
        if (isBefore(day, today) || isDateBooked(day) || !isSameMonth(day, currentDate)) return;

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
                    setError(`Julat itu merangkumi tarikh yang telah ditempah, jadi ${format(day, 'd MMMM', { locale: ms })} kini tarikh daftar masuk anda. Pilih tarikh daftar keluar.`);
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
            setError('Tiada sambungan internet. Semak sambungan anda dan tekan Bayar Deposit sekali lagi.');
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
                : 'Kami tidak dapat memulakan pembayaran. Tiada bayaran dikenakan. Sila cuba lagi, atau hubungi kami di WhatsApp +60 17-524 0056.');
            setIsSubmitting(false);
            return;
        }

        window.location.href = data.paymentUrl;
    };

    const weekDays = ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'];

    const canProceedStep1 = Boolean(selectedCheckIn && selectedCheckOut && isAvailable && !checkingAvailability);
    const step1Hint = !selectedCheckIn
        ? 'Pilih tarikh daftar masuk untuk meneruskan.'
        : !selectedCheckOut
            ? 'Pilih tarikh daftar keluar untuk meneruskan.'
            : checkingAvailability
                ? 'Menyemak kekosongan…'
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
        <div role="alert" className="mt-3 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm font-montserrat flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            {availabilityFailed && (
                <button
                    type="button"
                    onClick={() => setAvailabilityAttempt(attempt => attempt + 1)}
                    className="font-semibold underline underline-offset-2 hover:text-red-900 cursor-pointer"
                >
                    Cuba lagi
                </button>
            )}
        </div>
    );

    return (
        <div className="min-h-screen bg-cream">
            {/* Header */}
            <div className="bg-gradient-to-r from-ink to-brand text-white">
                <div className="max-w-4xl mx-auto px-4 sm:px-8 py-6">
                    <div className="flex items-center justify-between mb-6">
                        <Link href="/" className="flex items-center text-white/80 hover:text-white transition-colors font-montserrat text-sm">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                            </svg>
                            Kembali
                        </Link>
                        <p className="font-playfair text-xl font-bold">Tuah Suci Homestay</p>
                    </div>

                    {/* Step Indicator */}
                    {/* Three equal columns so the indicator fits any width; labels may wrap on narrow phones. */}
                    <ol className="grid grid-cols-3 max-w-md mx-auto" aria-label="Langkah tempahan">
                        {STEPS.map((step, index) => (
                            <li key={step.number} className="relative flex flex-col items-center text-center px-1" aria-current={currentStep === step.number ? 'step' : undefined}>
                                {index < STEPS.length - 1 && (
                                    // Runs from this circle's right edge to the next circle's left edge.
                                    <div aria-hidden="true" className={`
                    absolute top-5 left-[calc(50%+1.75rem)] right-[calc(-50%+1.75rem)] h-0.5 transition-all duration-300
                    ${currentStep > step.number ? 'bg-gold' : 'bg-on-dark-muted/40'}
                  `} />
                                )}
                                <div aria-hidden="true" className={`
                    w-10 h-10 rounded-full flex items-center justify-center font-montserrat font-bold text-sm
                    transition-all duration-300
                    ${currentStep >= step.number
                                        ? 'bg-gold border-2 border-gold text-ink'
                                        : 'border-2 border-on-dark-muted text-on-dark-muted'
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
                    ${currentStep >= step.number ? 'text-white' : 'text-on-dark-muted'}
                  `}>
                                    <span className="sr-only">Langkah {step.number}: </span>
                                    {step.label}
                                    {currentStep > step.number && <span className="sr-only"> (selesai)</span>}
                                </span>
                            </li>
                        ))}
                    </ol>
                </div>
            </div>

            {/* Content */}
            <main className="max-w-4xl mx-auto px-4 sm:px-8 py-8">

                {/* === STEP 1: Select Dates === */}
                {currentStep === 1 && (
                    <div className="animate-fadeIn">
                        <div className="text-center mb-8">
                            <h1 ref={stepHeadingRef} tabIndex={-1} className="text-3xl md:text-4xl font-playfair font-bold text-ink outline-none">Pilih Tarikh</h1>
                            <p className="text-ink-muted font-montserrat mt-2">Pilih tarikh daftar masuk dan daftar keluar anda</p>
                            <p className="text-gold-ink font-montserrat font-semibold mt-1">RM350 semalam</p>
                        </div>

                        {/* Date inputs for manual entry */}
                        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="check-in" className="block text-sm font-semibold text-ink font-montserrat mb-2">Daftar Masuk</label>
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
                                    <label htmlFor="check-out" className="block text-sm font-semibold text-ink font-montserrat mb-2">Daftar Keluar</label>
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
                                <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap justify-between items-center gap-2">
                                    <span className="text-ink-muted font-montserrat">{totalNights} malam × RM{PRICE_PER_NIGHT}</span>
                                    <span className="text-2xl font-playfair font-bold text-ink">RM{totalAmount.toLocaleString('ms-MY')}</span>
                                    <span className="w-full text-sm text-ink-muted font-montserrat">
                                        Bayar deposit RM{depositAmount} sekarang, baki RM{balanceAmount.toLocaleString('ms-MY')} pada hari daftar masuk.
                                    </span>
                                </div>
                            )}

                            <div aria-live="polite">
                                {checkingAvailability && (
                                    <div className="mt-3 flex items-center text-sm text-brand font-montserrat">
                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-brand mr-2" aria-hidden="true"></div>
                                        Menyemak kekosongan…
                                    </div>
                                )}
                            </div>

                            {errorBox}
                        </div>

                        {/* Calendar */}
                        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                            <div className="bg-gradient-to-r from-ink to-brand text-white p-4 flex justify-between items-center">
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
                                <div role="status" className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-3 text-sm font-montserrat flex flex-wrap items-center justify-between gap-3">
                                    <span>Sesetengah tarikh yang telah ditempah tidak dapat dimuatkan. Tarikh pilihan anda tetap akan disemak sebelum pembayaran.</span>
                                    <button
                                        type="button"
                                        onClick={() => setCalendarAttempt(attempt => attempt + 1)}
                                        className="font-semibold underline underline-offset-2 hover:text-amber-950 cursor-pointer"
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

                                                const booked = isDateBooked(day);
                                                const isToday = isSameDay(day, new Date());
                                                const isPast = isBefore(startOfDay(day), startOfDay(new Date()));
                                                const isCheckIn = Boolean(selectedCheckIn && isSameDay(day, selectedCheckIn));
                                                const isCheckOut = Boolean(selectedCheckOut && isSameDay(day, selectedCheckOut));
                                                const inRange = isInSelectedRange(day);
                                                const isClickable = !booked && !isPast;
                                                // A booked night inside the chosen stay (typed into the date boxes).
                                                // The check-out day is not a night, so a booked check-out day is fine.
                                                const bookedNight = booked && !isPast && (isCheckIn || inRange);

                                                const stateLabel = bookedNight ? `${isCheckIn ? 'tarikh daftar masuk' : 'dalam tempoh pilihan'}, tetapi telah ditempah`
                                                    : isCheckIn ? 'tarikh daftar masuk'
                                                        : isCheckOut ? 'tarikh daftar keluar'
                                                            : inRange ? 'dalam tempoh pilihan'
                                                                : isPast ? 'telah berlalu'
                                                                    : booked ? 'telah ditempah'
                                                                        : 'tersedia';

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
                              relative p-2 sm:p-3 text-center rounded-lg font-montserrat text-sm
                              transition-all duration-200
                              focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink
                              disabled:cursor-default
                              ${isPast ? 'text-ink-faint' : ''}
                              ${booked && !isPast && !isCheckOut ? 'bg-booked-soft text-booked line-through decoration-booked/60' : ''}
                              ${bookedNight ? 'ring-2 ring-booked font-bold' : ''}
                              ${!booked && !isPast && !isCheckIn && !isCheckOut && !inRange ? 'bg-avail-soft text-avail hover:bg-avail/15 cursor-pointer' : ''}
                              ${isCheckIn && !bookedNight ? 'bg-brand text-white font-bold' : ''}
                              ${isCheckOut ? 'bg-ink text-white font-bold' : ''}
                              ${inRange && !bookedNight ? 'bg-brand/15 text-ink' : ''}
                              ${isToday && !isCheckIn && !isCheckOut && !bookedNight ? 'ring-2 ring-brand' : ''}
                              ${isClickable ? 'motion-safe:hover:scale-105' : ''}
                            `}
                                                    >
                                                        {format(day, 'd')}
                                                        {isToday && !isCheckIn && !isCheckOut && (
                                                            <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2" aria-hidden="true">
                                                                <span className="relative inline-flex rounded-full h-2 w-2 bg-brand"></span>
                                                            </span>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </>
                                )}
                            </div>

                            <div className="border-t border-gray-100 p-3 bg-gray-50">
                                <div className="flex flex-wrap justify-center gap-4 text-xs font-montserrat text-ink">
                                    <div className="flex items-center"><div className="w-3 h-3 bg-avail-soft border border-avail/50 rounded mr-1.5" aria-hidden="true"></div>Tersedia</div>
                                    <div className="flex items-center"><span className="mr-1.5 px-1 rounded bg-booked-soft text-booked line-through decoration-booked/60 leading-none" aria-hidden="true">12</span>Ditempah</div>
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
                                        ? 'bg-gold text-ink hover:bg-gold-hover shadow-lg hover:shadow-xl motion-safe:hover:-translate-y-px motion-safe:active:translate-y-0 cursor-pointer'
                                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                    }
                `}
                            >
                                Seterusnya →
                            </button>
                        </div>
                    </div>
                )}

                {/* === STEP 2: Guest Details === */}
                {currentStep === 2 && (
                    <div className="animate-fadeIn">
                        <div className="text-center mb-8">
                            <h1 ref={stepHeadingRef} tabIndex={-1} className="text-3xl md:text-4xl font-playfair font-bold text-ink outline-none">Maklumat Tetamu</h1>
                            <p className="text-ink-muted font-montserrat mt-2">Sila isi maklumat anda untuk meneruskan tempahan</p>
                        </div>

                        {/* Booking summary mini card */}
                        <div className="bg-white rounded-xl shadow-md p-4 mb-6 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-6 font-montserrat text-sm">
                                <div>
                                    <span className="text-ink-muted block text-xs">Daftar Masuk</span>
                                    <span className="font-semibold text-ink">{selectedCheckIn ? format(selectedCheckIn, 'd MMM yyyy', { locale: ms }) : '-'}</span>
                                </div>
                                <svg className="w-4 h-4 text-ink/30" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                                </svg>
                                <div>
                                    <span className="text-ink-muted block text-xs">Daftar Keluar</span>
                                    <span className="font-semibold text-ink">{selectedCheckOut ? format(selectedCheckOut, 'd MMM yyyy', { locale: ms }) : '-'}</span>
                                </div>
                            </div>
                            <div className="font-playfair font-bold text-xl text-ink">
                                {totalNights} malam • RM{totalAmount.toLocaleString('ms-MY')}
                            </div>
                        </div>

                        {/* Form */}
                        <form id="guest-form" noValidate onSubmit={handleGuestSubmit}>
                            <div className="bg-white rounded-xl shadow-lg p-6 space-y-5">
                                {error && (
                                    <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm font-montserrat">{error}</div>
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
                                    {showError('name') && <p id={`${FIELD_IDS.name}-error`} className="mt-1.5 text-sm text-red-700 font-montserrat">{fieldErrors.name}</p>}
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
                                        {showError('phone') && <p id={`${FIELD_IDS.phone}-error`} className="mt-1.5 text-sm text-red-700 font-montserrat">{fieldErrors.phone}</p>}
                                    </div>
                                    <div>
                                        <label htmlFor={FIELD_IDS.email} className="block text-sm font-semibold text-ink font-montserrat mb-1.5">E-mel</label>
                                        <input
                                            id={FIELD_IDS.email} name="email" type="email" autoComplete="email" inputMode="email" maxLength={254}
                                            value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} onBlur={() => markTouched('email')}
                                            required aria-invalid={Boolean(showError('email'))} aria-describedby={showError('email') ? `${FIELD_IDS.email}-error` : undefined}
                                            placeholder="contoh@email.com"
                                            className={inputClass(Boolean(showError('email')))}
                                        />
                                        {showError('email') && <p id={`${FIELD_IDS.email}-error`} className="mt-1.5 text-sm text-red-700 font-montserrat">{fieldErrors.email}</p>}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div>
                                        <label htmlFor={FIELD_IDS.ic} className="block text-sm font-semibold text-ink font-montserrat mb-1.5">No. Kad Pengenalan</label>
                                        <input
                                            id={FIELD_IDS.ic} name="ic" type="text" autoComplete="off" maxLength={20}
                                            value={guestIc} onChange={(e) => setGuestIc(e.target.value)} onBlur={() => markTouched('ic')}
                                            required aria-invalid={Boolean(showError('ic'))} aria-describedby={showError('ic') ? `${FIELD_IDS.ic}-error` : undefined}
                                            placeholder="000000-00-0000"
                                            className={inputClass(Boolean(showError('ic')))}
                                        />
                                        {showError('ic') && <p id={`${FIELD_IDS.ic}-error`} className="mt-1.5 text-sm text-red-700 font-montserrat">{fieldErrors.ic}</p>}
                                    </div>
                                    <div>
                                        <label htmlFor="guest-count" className="block text-sm font-semibold text-ink font-montserrat mb-1.5">Bilangan Tetamu</label>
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
                                    className="px-6 py-3 rounded-lg font-montserrat font-semibold text-center text-ink bg-white border-2 border-gray-200 hover:border-brand transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                                >
                                    ← Kembali
                                </button>
                                <button
                                    type="submit"
                                    className="px-8 py-3.5 rounded-lg font-montserrat font-bold tracking-wide text-center transition-all duration-200 bg-gold text-ink hover:bg-gold-hover shadow-lg hover:shadow-xl motion-safe:hover:-translate-y-px cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                                >
                                    Seterusnya →
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* === STEP 3: Confirmation === */}
                {currentStep === 3 && (
                    <div className="animate-fadeIn">
                        <div className="text-center mb-8">
                            <h1 ref={stepHeadingRef} tabIndex={-1} className="text-3xl md:text-4xl font-playfair font-bold text-ink outline-none">Pengesahan Tempahan</h1>
                            <p className="text-ink-muted font-montserrat mt-2">Sila semak maklumat anda sebelum membuat pembayaran</p>
                        </div>

                        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                            {/* Booking Summary */}
                            <div className="bg-gradient-to-r from-ink to-brand text-white p-6">
                                <h2 className="font-playfair text-xl font-bold mb-1">Tuah Suci Homestay</h2>
                                <p className="text-white/70 font-montserrat text-sm">Pokok Sena, Kedah Darul Aman</p>
                            </div>

                            <div className="p-6 space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-cream rounded-lg p-4">
                                        <span className="text-xs text-ink-muted font-montserrat block mb-1">Daftar Masuk</span>
                                        <span className="font-semibold text-ink font-montserrat">{selectedCheckIn ? format(selectedCheckIn, 'd MMM yyyy', { locale: ms }) : '-'}</span>
                                    </div>
                                    <div className="bg-cream rounded-lg p-4">
                                        <span className="text-xs text-ink-muted font-montserrat block mb-1">Daftar Keluar</span>
                                        <span className="font-semibold text-ink font-montserrat">{selectedCheckOut ? format(selectedCheckOut, 'd MMM yyyy', { locale: ms }) : '-'}</span>
                                    </div>
                                </div>

                                <dl className="border-t border-gray-100 pt-4 space-y-3">
                                    {[
                                        ['Nama', guestName.trim()],
                                        ['No. Telefon', guestPhone.trim()],
                                        ['E-mel', guestEmail.trim()],
                                        ['No. IC', guestIc.trim()],
                                        ['Bilangan Tetamu', `${guestCount} orang`],
                                    ].map(([label, value]) => (
                                        <div key={label} className="flex justify-between gap-4 font-montserrat text-sm">
                                            <dt className="text-ink-muted shrink-0">{label}</dt>
                                            <dd className="font-semibold text-ink text-right min-w-0 break-words">{value}</dd>
                                        </div>
                                    ))}
                                </dl>

                                <div className="border-t border-gray-100 pt-4">
                                    <div className="flex justify-between font-montserrat text-sm mb-2">
                                        <span className="text-ink-muted">{totalNights} malam × RM{PRICE_PER_NIGHT}</span>
                                        <span className="text-ink">RM{totalAmount.toLocaleString('ms-MY')}</span>
                                    </div>
                                    <div className="flex justify-between font-montserrat text-sm mb-2 pt-2 border-t border-dashed border-gray-200">
                                        <span className="text-ink-muted">Baki, dibayar dalam talian pada hari daftar masuk</span>
                                        <span className="text-ink">RM{balanceAmount.toLocaleString('ms-MY')}</span>
                                    </div>
                                    <div className="flex justify-between items-center pt-2 border-t border-dashed border-gray-200">
                                        <span className="font-montserrat font-bold text-ink">Deposit perlu dibayar sekarang</span>
                                        <span className="font-playfair font-bold text-3xl text-ink">RM{depositAmount.toLocaleString('ms-MY')}</span>
                                    </div>
                                </div>

                                {error && (
                                    <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm font-montserrat">{error}</div>
                                )}

                                {/* Lock notice */}
                                <div className="bg-blue-50 border border-blue-200 px-4 py-3 rounded-lg flex gap-3 items-start">
                                    <svg className="w-5 h-5 shrink-0 text-blue-700 mt-px" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <div className="text-sm text-blue-700 font-montserrat space-y-1">
                                        <p>Tarikh anda disimpan selama <strong>30 minit</strong> selepas pembayaran dimulakan.</p>
                                        <p>
                                            Deposit RM{depositAmount} <strong>tidak akan dikembalikan</strong> jika tempahan dibatalkan.
                                            Baki RM{balanceAmount.toLocaleString('ms-MY')} dibayar secara dalam talian pada hari daftar masuk, sebelum kunci diserahkan.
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
                                className="px-6 py-3 rounded-lg font-montserrat font-semibold text-center text-ink bg-white border-2 border-gray-200 hover:border-brand transition-all duration-200 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                            >
                                ← Kembali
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
                                        ? 'bg-gray-400 cursor-not-allowed text-gray-600'
                                        : 'bg-gradient-to-r from-ink to-brand text-white shadow-lg hover:shadow-xl motion-safe:hover:-translate-y-px motion-safe:active:translate-y-0 cursor-pointer'
                                    }
                `}
                            >
                                {isSubmitting ? (
                                    <span className="flex items-center justify-center">
                                        <span className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2" aria-hidden="true"></span>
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
