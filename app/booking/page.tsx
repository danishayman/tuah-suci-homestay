"use client";

import { useState, useEffect, useRef, type FormEvent } from 'react';
import { format, differenceInCalendarDays, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, isBefore, isAfter, startOfDay, addDays } from 'date-fns';
import { ms } from 'date-fns/locale';
import { HOLD_MINUTES } from '@/app/lib/hold';
import HoldNotice from '@/app/components/HoldNotice';
import MonthCalendar from '@/app/components/MonthCalendar';
import { loadBookedNights } from "@/app/lib/bookedNights";
import Link from 'next/link';
import { ArrowRightIcon } from '@/app/components/icons';
import { usePricing } from '@/app/components/PricingProvider';
import { depositFor, formatRM, MAX_GUESTS, MAX_NIGHTS, quoteStay } from '@/app/lib/pricing';
import { useOnlineBooking } from '@/app/components/OnlineBookingProvider';
import { ONLINE_BOOKING_PAUSED } from '@/app/lib/booking-mode';
import { WHATSAPP_URL } from '@/app/lib/content';

const TAKEN_MESSAGE = 'Tarikh ni dah ditempah. Pilih tarikh lain ya.';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type GuestField = 'name' | 'phone' | 'email' | 'ic' | 'count';

const FIELD_IDS: Record<GuestField, string> = {
    name: 'guest-name',
    phone: 'guest-phone',
    email: 'guest-email',
    ic: 'guest-ic',
    count: 'guest-count',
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

// Departure day is free for another arrival.
function hasBookedDate(booked: Set<string>, start: Date, end: Date) {
    const first = format(start, 'yyyy-MM-dd');
    const last = format(end, 'yyyy-MM-dd');
    return Array.from(booked).some(day => day >= first && day < last);
}

function validateGuest(values: Record<GuestField, string>): Partial<Record<GuestField, string>> {
    const errors: Partial<Record<GuestField, string>> = {};
    const phoneDigits = values.phone.replace(/\D/g, '');

    if (!values.name.trim()) errors.name = 'Isi bahagian ni dulu ya.';

    if (!values.phone.trim()) errors.phone = 'Isi bahagian ni dulu ya.';
    else if (phoneDigits.length < 9 || phoneDigits.length > 15) errors.phone = 'Semak nombor telefon. Contohnya 012-3456789.';

    if (values.email.trim() && !EMAIL_PATTERN.test(values.email.trim())) errors.email = 'Semak alamat e-mel. Contohnya nama@email.com.';

    if (!/^\d{1,20}$/.test(values.ic)) errors.ic = 'Masukkan nombor IC menggunakan angka sahaja.';

    if (!values.count) errors.count = 'Isi bahagian ni dulu ya.';
    else if (!/^\d+$/.test(values.count) || Number(values.count) < 1 || Number(values.count) > MAX_GUESTS) errors.count = `Masukkan bilangan tetamu dari 1 hingga ${MAX_GUESTS}.`;

    return errors;
}

const inputBase = 'w-full px-4 py-3 rounded-lg border-2 focus:ring-2 outline-none transition-all font-montserrat text-ink';
const inputClass = (invalid: boolean) => `${inputBase} ${invalid
    ? 'border-danger focus:border-danger focus:ring-danger/20'
    : 'border-field focus:border-brand focus:ring-brand/20'}`;

export default function BookingPage() {
    if (useOnlineBooking()) return <BookingForm />;

    return (
        <main className="flex min-h-screen items-center justify-center bg-cream px-4 py-12">
            <section className="w-full max-w-md rounded-2xl border border-line bg-white p-4 sm:p-6">
                <h1 className="font-playfair text-2xl font-extrabold text-ink">Tempahan melalui WhatsApp</h1>
                <p className="mt-3 text-ink-muted">{ONLINE_BOOKING_PAUSED}</p>
                <div className="mt-5 border-t border-line pt-4">
                    <h2 className="text-base font-extrabold text-ink">Semak tarikh kosong</h2>
                    <p className="mt-0.5 text-xs font-semibold text-ink-muted">Kalendar ni untuk semakan sahaja.</p>
                    <MonthCalendar />
                </div>
                <div className="mt-6 flex flex-wrap items-center gap-4">
                    <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-brand px-4 py-2.5 font-bold text-white hover:bg-brand-deep">
                        WhatsApp Kami
                    </a>
                    <Link href="/" className="font-semibold text-brand underline underline-offset-4">Kembali ke laman utama</Link>
                </div>
            </section>
        </main>
    );
}

function BookingForm() {
    const pricing = usePricing();
    const [currentStep, setCurrentStep] = useState(1);
    const stepHeadingRef = useRef<HTMLHeadingElement>(null);
    const hasChangedStep = useRef(false);

    // Calendar state
    const [currentDate, setCurrentDate] = useState(new Date());
    const [booked, setBooked] = useState(new Set<string>());
    const [editing, setEditing] = useState<'in' | 'out' | null>(null);
    const fieldsRef = useRef<HTMLDivElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!editing) return;
        const dismiss = (event: Event) => {
            if (!fieldsRef.current?.contains(event.target as Node)) setEditing(null);
        };
        document.addEventListener('pointerdown', dismiss);
        document.addEventListener('focusin', dismiss);
        popupRef.current?.focus({ preventScroll: true });
        popupRef.current?.scrollIntoView({ block: 'nearest' });
        return () => {
            document.removeEventListener('pointerdown', dismiss);
            document.removeEventListener('focusin', dismiss);
        };
    }, [editing]);
    const initialDates = useRef<{checkIn: Date; checkOut: Date | null} | null>(null);
    const [calendarLoading, setCalendarLoading] = useState(true);
    const [calendarError, setCalendarError] = useState(false);
    const [calendarAttempt, setCalendarAttempt] = useState(0);

    useEffect(() => {
        const refresh = () => setCalendarAttempt(n => n + 1);
        window.addEventListener('tuah:hold-ended', refresh);
        return () => window.removeEventListener('tuah:hold-ended', refresh);
    }, []);

    // Date selection
    const [selectedCheckIn, setSelectedCheckIn] = useState<Date | null>(null);
    const [selectedCheckOut, setSelectedCheckOut] = useState<Date | null>(null);

    // Guest details
    const [guestName, setGuestName] = useState('');
    const [guestPhone, setGuestPhone] = useState('');
    const [guestEmail, setGuestEmail] = useState('');
    const [guestIc, setGuestIc] = useState('');
    const [guestCount, setGuestCount] = useState('1');
    const [touched, setTouched] = useState<Record<GuestField, boolean>>({ name: false, phone: false, email: false, ic: false, count: false });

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
    const quote = selectedCheckIn && selectedCheckOut
        ? quoteStay(pricing, format(selectedCheckIn, 'yyyy-MM-dd'), format(selectedCheckOut, 'yyyy-MM-dd'))
        : null;
    const totalAmount = (quote?.totalCents ?? 0) / 100;
    const priceLines = quote?.lines.map(line =>
        `${line.nights} malam × ${formatRM(line.nightlyRate)}${line.label ? ` (${line.label})` : ''}`) ?? [];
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
        initialDates.current = { checkIn, checkOut };
        setCurrentDate(checkIn);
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
            try {
                // Include all possible stays crossing either boundary of the visible month.
                const nights = await loadBookedNights(
                    format(addDays(monthStart, -MAX_NIGHTS), 'yyyy-MM-dd'),
                    format(addDays(monthEnd, MAX_NIGHTS + 1), 'yyyy-MM-dd')
                );
                if (cancelled) return;
                setBooked(nights);
                const pending = initialDates.current;
                if (pending && isSameMonth(pending.checkIn, monthStart)) {
                    initialDates.current = null;
                    const { checkIn, checkOut } = pending;
                    if (nights.has(format(checkIn, 'yyyy-MM-dd'))) {
                        setError(TAKEN_MESSAGE);
                    } else {
                        setSelectedCheckIn(checkIn);
                        if (checkOut && isAfter(checkOut, checkIn) && differenceInCalendarDays(checkOut, checkIn) <= MAX_NIGHTS) {
                            if (hasBookedDate(nights, checkIn, checkOut)) setError(TAKEN_MESSAGE);
                            else setSelectedCheckOut(checkOut);
                        }
                    }
                }
            } catch {
                if (!cancelled) {
                    setBooked(new Set());
                    setCalendarError(true);
                }
            } finally {
                if (!cancelled) setCalendarLoading(false);
            }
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
            if (!selectedCheckIn || !selectedCheckOut) {
                setCheckingAvailability(false);
                return;
            }

            if (differenceInCalendarDays(selectedCheckOut, selectedCheckIn) > MAX_NIGHTS) {
                setError(`Boleh tempah sampai ${MAX_NIGHTS} malam. Pilih tarikh check-out yang lebih awal.`);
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
                setError('Kami tak dapat semak tarikh ni. Semak sambungan internet dan cuba lagi.');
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

    const isDateBooked = (date: Date) => booked.has(format(date, 'yyyy-MM-dd'));

    const isInSelectedRange = (date: Date) => {
        if (!selectedCheckIn || !selectedCheckOut) return false;
        return isAfter(date, selectedCheckIn) && isBefore(date, selectedCheckOut);
    };

    const pickingCheckout = editing === 'out' || (!editing && selectedCheckIn && !selectedCheckOut);
    const validCheckout = (day: Date) => selectedCheckIn && isAfter(day, selectedCheckIn)
        && differenceInCalendarDays(day, selectedCheckIn) <= MAX_NIGHTS
        && !hasBookedDate(booked, selectedCheckIn, day);

    const handleDateClick = (day: Date) => {
        if (calendarLoading || calendarError || isBefore(day, startOfDay(new Date()))) return;
        if (pickingCheckout && validCheckout(day)) {
            setSelectedCheckOut(day);
        } else {
            if (editing === 'out' || isDateBooked(day)) return;
            setSelectedCheckIn(day);
            const keepCheckout = editing === 'in' && selectedCheckOut && isAfter(selectedCheckOut, day)
                && differenceInCalendarDays(selectedCheckOut, day) <= MAX_NIGHTS
                && !hasBookedDate(booked, day, selectedCheckOut);
            if (!keepCheckout) setSelectedCheckOut(null);
        }
        closePicker();
        setError(null);
        setIsAvailable(null);
        setAvailabilityAttempt(attempt => attempt + 1);
    };

    // Guest details validation
    const fieldErrors = validateGuest({ name: guestName, phone: guestPhone, email: guestEmail, ic: guestIc, count: guestCount });
    const showError = (field: GuestField) => touched[field] && fieldErrors[field];
    const markTouched = (field: GuestField) => setTouched(prev => ({ ...prev, [field]: true }));

    const handleGuestSubmit = (e: FormEvent) => {
        e.preventDefault();
        const firstInvalid = (Object.keys(FIELD_IDS) as GuestField[]).find(field => fieldErrors[field]);
        if (firstInvalid) {
            setTouched({ name: true, phone: true, email: true, ic: true, count: true });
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
                    guestCount: Number(guestCount),
                    checkIn: format(selectedCheckIn, 'yyyy-MM-dd'),
                    checkOut: format(selectedCheckOut, 'yyyy-MM-dd'),
                    expectedTotalCents: quote?.totalCents,
                }),
            });
        } catch {
            setError('Semak sambungan internet dan tekan Bayar Deposit sekali lagi.');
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
                : 'Tak dapat mulakan bayaran. Cuba lagi atau WhatsApp kami di +60 17-524 0056.');
            setIsSubmitting(false);
            return;
        }

        window.location.assign(data.paymentUrl);
    };

    const weekDays = ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'];

    const canProceedStep1 = Boolean(!calendarLoading && !calendarError && selectedCheckIn && selectedCheckOut && isAvailable && !checkingAvailability);
    const step1Hint = !selectedCheckIn
        ? 'Pilih tarikh check-in dulu.'
        : !selectedCheckOut
            ? 'Pilih tarikh check-out pula.'
            : checkingAvailability
                ? 'Tengah semak tarikh…'
                : null;

    function closePicker() {
        if (editing) document.getElementById(`check-${editing}`)?.focus({ preventScroll: true });
        setEditing(null);
    }

    const editDate = (field: 'in' | 'out') => {
        if (editing === field) return closePicker();
        setEditing(field);
        const date = field === 'in' ? selectedCheckIn : selectedCheckOut ?? selectedCheckIn;
        if (date && !isSameMonth(date, currentDate)) setCurrentDate(date);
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

    const renderCalendar = (popup: boolean) => (
        <div role="group" aria-label={pickingCheckout ? 'Pilih tarikh check-out' : 'Pilih tarikh check-in'} className="bg-white rounded-2xl border border-line shadow-[0_14px_40px_-28px_rgba(34,41,46,0.5)] overflow-hidden">
            <div className="bg-brand text-white p-4 flex justify-between items-center">
                <button type="button" onClick={prevMonth} className="p-3 -m-1 rounded-full hover:bg-white/20 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" aria-label="Bulan sebelumnya">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                </button>
                <h2 lang="en" className="font-montserrat font-semibold text-lg" aria-live="polite">{format(currentDate, 'MMMM yyyy')}</h2>
                <button type="button" onClick={nextMonth} className="p-3 -m-1 rounded-full hover:bg-white/20 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" aria-label="Bulan seterusnya">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                </button>
            </div>

            {calendarError && !calendarLoading && (
                <div role="status" className="bg-warning/10 border-b border-warning/30 text-ink px-4 py-3 text-sm font-montserrat flex flex-wrap items-center justify-between gap-3">
                    <span>Tarikh kosong tak dapat disemak. Cuba lagi untuk pilih tarikh.</span>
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

                                const booked = isDateBooked(day) && !(pickingCheckout && validCheckout(day));
                                const isToday = isSameDay(day, new Date());
                                const isPast = isBefore(startOfDay(day), startOfDay(new Date()));
                                const isCheckIn = Boolean(selectedCheckIn && isSameDay(day, selectedCheckIn));
                                const isCheckOut = Boolean(selectedCheckOut && isSameDay(day, selectedCheckOut));
                                const inRange = isInSelectedRange(day);
                                // An occupied night can still be selected for departure.
                                const canDepart = pickingCheckout && validCheckout(day);
                                const canArrive = editing !== 'out' && !isDateBooked(day);
                                const isClickable = !calendarError && !booked && !isPast && (canDepart || canArrive);
                                const stateLabel = canDepart && isDateBooked(day) ? 'check-out sahaja' : booked ? 'dah ditempah'
                                    : isPast ? 'tarikh lepas'
                                    : isCheckIn ? 'tarikh check-in'
                                    : isCheckOut ? 'tarikh check-out'
                                    : inRange ? 'dalam tarikh pilihan'
                                    : !isClickable ? 'tak tersedia' : 'kosong';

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
                                            relative ${popup ? 'py-2' : 'p-2 sm:p-3'} text-center rounded-lg border-[1.5px] border-transparent font-montserrat text-sm tabular-nums
                                            transition-all duration-200
                                            focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink
                                            disabled:cursor-default
                                            ${booked && !isCheckOut ? '!border-booked/30 bg-booked-soft text-booked font-bold line-through decoration-2'
                                              : isCheckIn || inRange ? 'bg-brand text-white font-bold'
                                              : isCheckOut ? 'bg-ink text-white font-bold'
                                              : isClickable ? 'bg-white !border-line text-ink font-semibold hover:!border-brand cursor-pointer'
                                              : 'text-ink-faint'}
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
                    <div className="flex items-center"><span className="mr-1.5 h-3 w-3 rounded-[3px] border border-booked bg-booked-soft" aria-hidden="true"></span>Ditempah</div>
                    <div className="flex items-center"><div className="w-3 h-3 bg-brand rounded mr-1.5" aria-hidden="true"></div>Dipilih</div>
                </div>
            </div>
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
                            <p className="text-brand font-montserrat font-semibold mt-1">{formatRM(pricing.nightlyRate)} semalam</p>
                        </div>

                        {/* Both fields use the same availability-aware calendar. */}
                        <div className="bg-white rounded-2xl border border-line shadow-[0_14px_40px_-28px_rgba(34,41,46,0.5)] p-6 mb-6">
                            <div ref={fieldsRef} className="relative grid grid-cols-1 sm:grid-cols-2 gap-4"
                                onKeyDown={event => { if (event.key === 'Escape') closePicker(); }}>
                                {(['in', 'out'] as const).map(field => {
                                    const date = field === 'in' ? selectedCheckIn : selectedCheckOut;
                                    return (
                                        <div key={field}>
                                            <label htmlFor={`check-${field}`} className="block text-sm font-semibold text-ink font-montserrat mb-2">Check-{field}</label>
                                            <button
                                                type="button"
                                                id={`check-${field}`}
                                                aria-label={`Check-${field}, ${date ? format(date, 'dd-MM-yyyy') : 'pilih tarikh'}`}
                                                aria-haspopup="dialog"
                                                aria-controls={editing === field ? "date-picker" : undefined}
                                                aria-expanded={editing === field}
                                                disabled={field === 'out' && !selectedCheckIn}
                                                onClick={() => editDate(field)}
                                                className={`${inputClass(false)} flex items-center justify-between aria-expanded:border-brand aria-expanded:bg-wall disabled:opacity-60`}
                                            >
                                                {date ? format(date, 'dd-MM-yyyy') : 'dd-mm-yyyy'}
                                                <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                    <rect x="3" y="5" width="18" height="16" rx="2" />
                                                    <path d="M7 3v4m10-4v4M3 11h18" />
                                                </svg>
                                            </button>
                                            {editing === field && (
                                                <div id="date-picker" role="dialog" aria-label={`Pilih tarikh check-${field}`}
                                                    ref={popupRef} tabIndex={-1}
                                                    className={`absolute z-30 mt-2 max-h-[80dvh] overflow-y-auto w-full max-w-sm rounded-2xl bg-white shadow-xl outline-none ${field === 'in' ? 'left-0' : 'right-0'}`}>
                                                    {renderCalendar(true)}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Price summary */}
                            {totalNights > 0 && (
                                <div className="mt-4 pt-4 border-t border-line flex flex-wrap justify-between items-center gap-2">
                                    <span className="text-ink-muted font-montserrat">{priceLines.map(line => <span key={line} className="block">{line}</span>)}</span>
                                    <span className="text-2xl font-playfair font-bold text-ink">{formatRM(Math.round(totalAmount * 100))}</span>
                                    <span className="w-full text-sm text-ink-muted font-montserrat">
                                        Bayar deposit {formatRM(Math.round(depositAmount * 100))} sekarang dan baki {formatRM(Math.round(balanceAmount * 100))} bila-bila masa sebelum atau pada hari check-in.
                                    </span>
                                </div>
                            )}

                            <div aria-live="polite">
                                {checkingAvailability && (
                                    <div className="mt-3 flex items-center text-sm text-brand font-montserrat">
                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-brand mr-2" aria-hidden="true"></div>
                                        Tengah semak tarikh…
                                    </div>
                                )}
                            </div>

                            {errorBox}
                        </div>

                        {renderCalendar(false)}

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
                            <p className="text-ink-muted font-montserrat mt-2">Isi maklumat tetamu di bawah dulu ya.</p>
                        </div>

                        {/* Booking summary mini card */}
                        <div className="bg-white rounded-2xl border border-line p-4 mb-6 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-6 font-montserrat text-sm">
                                <div>
                                    <span className="text-ink-muted block text-xs">Check-in</span>
                                    <span className="font-semibold text-ink">{selectedCheckIn ? format(selectedCheckIn, 'dd-MM-yyyy') : '-'}</span>
                                </div>
                                <svg className="w-4 h-4 text-ink/30" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                                </svg>
                                <div>
                                    <span className="text-ink-muted block text-xs">Check-out</span>
                                    <span className="font-semibold text-ink">{selectedCheckOut ? format(selectedCheckOut, 'dd-MM-yyyy') : '-'}</span>
                                </div>
                            </div>
                            <div className="font-playfair font-bold text-xl text-ink">
                                {totalNights} malam • {formatRM(Math.round(totalAmount * 100))}
                            </div>
                        </div>

                        {/* Form */}
                        <form id="guest-form" noValidate onSubmit={handleGuestSubmit}>
                            <p className="mb-4 text-sm leading-relaxed text-ink-muted">
                                Kami guna maklumat ni untuk urus tempahan dan semak identiti masa check-in.{' '}
                                <Link href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline underline-offset-4">Baca Privacy policy</Link>
                            </p>
                            <div className="bg-white rounded-2xl border border-line shadow-[0_14px_40px_-28px_rgba(34,41,46,0.5)] p-6 space-y-5">
                                {error && (
                                    <div role="alert" className="bg-booked-soft border border-danger/30 text-danger px-4 py-3 rounded-lg text-sm font-montserrat">{error}</div>
                                )}

                                <div>
                                    <label htmlFor={FIELD_IDS.name} className="block text-sm font-semibold text-ink font-montserrat mb-1.5">Nama Penuh <span className="ml-1 text-xs font-medium text-ink-muted">Wajib</span></label>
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
                                        <label htmlFor={FIELD_IDS.phone} className="block text-sm font-semibold text-ink font-montserrat mb-1.5">No. Telefon <span className="ml-1 text-xs font-medium text-ink-muted">Wajib</span></label>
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
                                        <label htmlFor={FIELD_IDS.email} className="block text-sm font-semibold text-ink font-montserrat mb-1.5">E-mel <span className="ml-1 text-xs font-medium text-ink-muted">Pilihan</span></label>
                                        <input
                                            id={FIELD_IDS.email} name="email" type="email" autoComplete="email" inputMode="email" maxLength={254}
                                            value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} onBlur={() => markTouched('email')}
                                            aria-invalid={Boolean(showError('email'))} aria-describedby={showError('email') ? `${FIELD_IDS.email}-error` : undefined}
                                            placeholder="contoh@email.com"
                                            className={inputClass(Boolean(showError('email')))}
                                        />
                                        {showError('email') && <p id={`${FIELD_IDS.email}-error`} className="mt-1.5 text-sm text-danger font-montserrat">{fieldErrors.email}</p>}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div>
                                        <label htmlFor={FIELD_IDS.ic} className="block text-sm font-semibold text-ink font-montserrat mb-1.5">No. IC <span className="ml-1 text-xs font-medium text-ink-muted">Wajib</span></label>
                                        <input
                                            id={FIELD_IDS.ic} name="ic" type="text" inputMode="numeric" pattern="[0-9]+" autoComplete="off"
                                            value={guestIc} onChange={(e) => setGuestIc(e.target.value.replace(/\D/g, '').slice(0, 20))} onBlur={() => markTouched('ic')}
                                            required aria-invalid={Boolean(showError('ic'))} aria-describedby={showError('ic') ? `${FIELD_IDS.ic}-error` : undefined}
                                            placeholder="000000000000"
                                            className={inputClass(Boolean(showError('ic')))}
                                        />
                                        {showError('ic') && <p id={`${FIELD_IDS.ic}-error`} className="mt-1.5 text-sm text-danger font-montserrat">{fieldErrors.ic}</p>}
                                    </div>
                                    <div>
                                        <label htmlFor={FIELD_IDS.count} className="block text-sm font-semibold text-ink font-montserrat mb-1.5">Bilangan Tetamu <span className="ml-1 text-xs font-medium text-ink-muted">Wajib</span></label>
                                        <input
                                            id={FIELD_IDS.count} name="guestCount" type="number" inputMode="numeric" min={1} max={MAX_GUESTS} step={1}
                                            value={guestCount} onChange={e => setGuestCount(e.target.value)}
                                            onBlur={() => markTouched('count')}
                                            required aria-invalid={Boolean(showError('count'))} aria-describedby={showError('count') ? 'guest-count-error' : undefined}
                                            className={inputClass(Boolean(showError('count')))}
                                        />
                                        {showError('count') && <p id="guest-count-error" className="mt-1.5 text-sm text-danger font-montserrat">{fieldErrors.count}</p>}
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
                            <h1 ref={stepHeadingRef} tabIndex={-1} className="text-3xl md:text-4xl font-playfair font-extrabold text-ink outline-none">Semak Tempahan</h1>
                            <p className="text-ink-muted font-montserrat mt-2">Pastikan tarikh dan maklumat tetamu betul sebelum bayar.</p>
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
                                        <span className="font-semibold text-ink font-montserrat">{selectedCheckIn ? format(selectedCheckIn, 'dd-MM-yyyy') : '-'}</span>
                                    </div>
                                    <div className="bg-cream rounded-lg p-4">
                                        <span className="text-xs text-ink-muted font-montserrat block mb-1">Check-out</span>
                                        <span className="font-semibold text-ink font-montserrat">{selectedCheckOut ? format(selectedCheckOut, 'dd-MM-yyyy') : '-'}</span>
                                    </div>
                                </div>

                                <dl className="border-t border-line pt-4 space-y-3">
                                    {[
                                        ['Nama', guestName.trim()],
                                        ['No. Telefon', guestPhone.trim()],
                                        ...(guestEmail.trim() ? [['E-mel', guestEmail.trim()]] : []),
                                        ['No. IC', guestIc.trim()],
                                        ['Tetamu', `${Number(guestCount)} orang`],
                                    ].map(([label, value]) => (
                                        <div key={label} className="flex justify-between gap-4 font-montserrat text-sm">
                                            <dt className="text-ink-muted shrink-0">{label}</dt>
                                            <dd className="font-semibold text-ink text-right min-w-0 break-words">{value}</dd>
                                        </div>
                                    ))}
                                </dl>

                                <div className="border-t border-line pt-4">
                                    <div className="flex justify-between font-montserrat text-sm mb-2">
                                        <span className="text-ink-muted">{priceLines.map(line => <span key={line} className="block">{line}</span>)}</span>
                                        <span className="text-ink">{formatRM(Math.round(totalAmount * 100))}</span>
                                    </div>
                                    <div className="flex justify-between font-montserrat text-sm mb-2 pt-2 border-t border-dashed border-line">
                                        <span className="text-ink-muted">Baki (sebelum atau pada hari check-in)</span>
                                        <span className="text-ink">{formatRM(Math.round(balanceAmount * 100))}</span>
                                    </div>
                                    <div className="flex justify-between items-center pt-2 border-t border-dashed border-line">
                                        <span className="font-montserrat font-bold text-ink">Bayar deposit sekarang</span>
                                        <span className="font-playfair font-bold text-3xl text-ink">{formatRM(Math.round(depositAmount * 100))}</span>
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
                                        <p>Tarikh yang anda pilih akan diperuntukkan untuk tempahan anda selama <strong>{HOLD_MINUTES} minit</strong> selepas anda menekan butang Bayar Deposit.</p>
                                        <p>
                                            Deposit sebanyak {formatRM(Math.round(depositAmount * 100))} <strong>tidak akan dipulangkan</strong> sekiranya anda membatalkan tempahan.
                                            Baki sebanyak {formatRM(Math.round(balanceAmount * 100))} boleh dijelaskan secara dalam talian pada bila-bila masa selepas tempahan disahkan, termasuk pada hari daftar masuk sebelum pengambilan kunci.
                                        </p>
                                        <p className="flex flex-wrap gap-x-4 gap-y-2 pt-1 font-semibold underline-offset-4">
                                            <Link href="/refund-policy" target="_blank" rel="noopener noreferrer" className="underline">Refund policy</Link>
                                            <Link href="/shipping-policy" target="_blank" rel="noopener noreferrer" className="underline">Shipping Policy</Link>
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
                                    `Bayar Deposit — ${formatRM(Math.round(depositAmount * 100))}`
                                )}
                            </button>
                        </div>
                        {isSubmitting && (
                            <p role="status" className="mt-3 text-sm font-montserrat text-ink-muted sm:text-right">
                                Sila tunggu sehingga halaman pembayaran dibuka. Jangan muat semula halaman ini atau tutup pelayar.
                            </p>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}
