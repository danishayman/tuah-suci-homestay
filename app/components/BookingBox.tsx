"use client";

import { loadBookedNights } from "@/app/lib/bookedNights";
import HoldNotice from "./HoldNotice";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { depositFor, formatRM, MAX_NIGHTS, quoteStay, todayInMalaysia } from "@/app/lib/pricing";
import {
    addDaysIso, bookingHref, dayNumber, longDate, monthLabel, monthStartIso, nightsOf, SELECTION_EVENT, SHORT_DAYS, shortDate, weekdayIndex,
    type Selection,
} from "@/app/lib/stayDates";
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon, WhatsAppIcon } from "./icons";
import { WHATSAPP_URL } from "@/app/lib/content";
import { usePricing } from "./PricingProvider";

const MONTH_BUTTON = "flex h-11 w-11 items-center justify-center rounded-full text-brand transition-colors hover:bg-wall disabled:cursor-default disabled:text-ink-faint disabled:hover:bg-transparent";

const subscribeNever = () => () => {};

export default function BookingBox() {
    const pricing = usePricing();
    // The page is built ahead of time, so "today" comes from the visitor's clock (null while prerendering).
    const today = useSyncExternalStore(subscribeNever, todayInMalaysia, () => null);
    // Months ahead of the current one.
    const [monthOffset, setMonthOffset] = useState(0);
    const month = today && monthStartIso(today, monthOffset);
    const nights = useMemo(() => {
        const days: string[] = [];
        if (month) for (let day = month; day < monthStartIso(month, 1); day = addDaysIso(day, 1)) days.push(day);
        return days;
    }, [month]);
    // Taken nights for one month, or null if they could not be loaded.
    const [loaded, setLoaded] = useState<{ month: string; booked: Set<string> | null } | null>(null);
    const [attempt, setAttempt] = useState(0);
    const current = loaded?.month === month ? loaded : null;
    const booked = current?.booked ?? null;
    const failed = current !== null && current.booked === null;
    // Chosen nights, first and last inclusive. Check-out is the morning after `last`.
    const [first, setFirst] = useState<string | null>(null);
    const [last, setLast] = useState<string | null>(null);

    useEffect(() => {
        const refresh = () => setAttempt(n => n + 1);
        window.addEventListener('tuah:hold-ended', refresh);
        return () => window.removeEventListener('tuah:hold-ended', refresh);
    }, []);

    useEffect(() => {
        if (!month) return;
        let cancelled = false;
        // Starts early enough to check a stay that begins in an earlier month.
        loadBookedNights(addDaysIso(month, -MAX_NIGHTS), monthStartIso(month, 1))
            .then((set) => { if (!cancelled) setLoaded({ month, booked: set }); })
            .catch(() => { if (!cancelled) setLoaded({ month, booked: null }); });
        return () => { cancelled = true; };
    }, [month, attempt]);

    const selection: Selection | null = first && last ? { checkIn: first, checkOut: addDaysIso(last, 1) } : null;

    useEffect(() => {
        window.dispatchEvent(new CustomEvent(SELECTION_EVENT, { detail: selection }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [first, last]);

    const pick = (night: string) => {
        if (!today || night < today || !booked || booked.has(night)) return;
        // A single chosen night grows to a range; anything else starts over.
        if (first && last && first === last && night > first && night < addDaysIso(first, MAX_NIGHTS)) {
            const crossesBooked = Array.from(booked).some((n) => n >= first && n < night);
            if (!crossesBooked) {
                setLast(night);
                return;
            }
        }
        setFirst(night);
        setLast(night);
    };

    const count = selection ? nightsOf(selection) : 0;
    const quote = selection ? quoteStay(pricing, selection.checkIn, selection.checkOut) : null;
    const totalCents = quote?.totalCents ?? 0;
    const specialLines = quote?.lines.filter((line) => line.label) ?? [];
    const depositCents = depositFor(count, totalCents);
    const inRange = (night: string) => Boolean(first && last && night >= first && night <= last);

    return (
        <section id="tempah" aria-labelledby="tempah-heading" className="scroll-mt-20 rounded-2xl border border-line bg-white p-4 shadow-[0_14px_40px_-24px_rgba(34,41,46,0.45)] sm:p-5">
            <HoldNotice />
            <p className="text-sm font-semibold text-ink-muted">
                <span className="font-playfair text-[26px] font-extrabold text-ink">{formatRM(pricing.nightlyRate)}</span> / malam · satu rumah
            </p>
            <h2 id="tempah-heading" className="mt-3 text-base font-extrabold text-ink">Semak tarikh kosong</h2>
            <p className="mt-0.5 text-xs font-semibold text-ink-muted">Tekan malam pertama, lepas tu malam terakhir.</p>

            <div className="mt-2 flex items-center justify-between">
                <button type="button" onClick={() => setMonthOffset((n) => n - 1)} disabled={monthOffset === 0} aria-label="Bulan sebelumnya" className={MONTH_BUTTON}>
                    <ChevronLeftIcon className="h-5 w-5" />
                </button>
                <h3 id="tempah-month" lang="en" aria-live="polite" className="text-lg font-extrabold text-ink">{month && monthLabel(month)}</h3>
                <button type="button" onClick={() => setMonthOffset((n) => n + 1)} disabled={!month} aria-label="Bulan seterusnya" className={MONTH_BUTTON}>
                    <ChevronRightIcon className="h-5 w-5" />
                </button>
            </div>

            {failed ? (
                <div role="alert" className="mt-3 rounded-xl bg-cream px-4 py-4 text-sm">
                    <p className="font-semibold text-ink">Kalendar tak dapat dipaparkan sekarang.</p>
                    <p className="mt-1 text-ink-muted">Cuba lagi atau buka kalendar penuh.</p>
                    <button
                        type="button"
                        onClick={() => {
                            setLoaded(null);
                            setAttempt((a) => a + 1);
                        }}
                        className="mt-3 rounded-lg border-2 border-brand px-4 py-2 text-sm font-bold text-brand transition-colors hover:bg-brand hover:text-white"
                    >
                        Cuba lagi
                    </button>
                </div>
            ) : (
                <>
                <div aria-hidden="true" className="mt-1 grid grid-cols-7 gap-1.5 text-center text-xs font-bold text-ink-muted">
                    {SHORT_DAYS.map((day) => <span key={day} className="py-1">{day}</span>)}
                </div>
                <ul className="grid grid-cols-7 gap-1.5" aria-labelledby="tempah-month" aria-busy={!booked}>
                    {!month && Array.from({ length: 35 }, (_, i) => (
                        <li key={i} aria-hidden="true" className="h-11 animate-pulse rounded-lg bg-wall motion-reduce:animate-none" />
                    ))}
                    {nights.map((night, i) => {
                        const past = today !== null && night < today;
                        const taken = !past && (booked?.has(night) ?? false);
                        const chosen = inRange(night);
                        const state = past ? "dah lepas" : !booked ? "sedang dimuatkan" : taken ? "Ditempah" : chosen ? "dipilih" : "kosong";
                        return (
                            <li key={night} style={i === 0 ? { gridColumnStart: weekdayIndex(night) + 1 } : undefined}>
                                <button
                                    type="button"
                                    onClick={() => pick(night)}
                                    disabled={past || !booked || taken}
                                    aria-pressed={chosen}
                                    aria-current={night === today ? "date" : undefined}
                                    aria-label={`Malam ${longDate(night)}, ${state}`}
                                    className={`flex h-11 w-full items-center justify-center rounded-lg border-[1.5px] text-base font-extrabold tabular-nums transition-colors duration-150 ${
                                        past
                                            ? "cursor-default border-transparent font-semibold text-ink-faint"
                                            : !booked
                                            ? "cursor-wait border-transparent bg-wall text-ink-muted"
                                            : taken
                                                ? "cursor-not-allowed border-booked/30 bg-booked-soft text-booked"
                                                : chosen
                                                    ? "border-brand bg-brand text-white"
                                                    : "border-line bg-white text-ink hover:border-brand"
                                    }`}
                                >
                                    <span className={taken ? "line-through decoration-2" : night === today ? "underline decoration-2 underline-offset-4" : ""}>{dayNumber(night)}</span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
                </>
            )}

            {!failed && (
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-ink-muted" aria-hidden="true">
                    <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-[3px] border-[1.5px] border-field" />Kosong</span>
                    <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-[3px] border border-booked bg-booked-soft" />Ditempah</span>
                    <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-[3px] bg-brand" />Dipilih</span>
                </div>
            )}

            <div className="mt-4 border-t border-line pt-3" aria-live="polite">
                {selection ? (
                    <>
                        <div className="flex justify-between text-sm font-semibold text-ink-muted">
                            <span>{shortDate(selection.checkIn)} – {shortDate(selection.checkOut)} · {count} malam</span>
                            <span className="font-extrabold text-ink">{formatRM(totalCents)}</span>
                        </div>
                        {specialLines.map((line) => (
                            <p key={line.label} className="mt-1 text-xs font-semibold text-ink-muted">
                                Termasuk {line.nights} malam harga {line.label}, {formatRM(line.nightlyRate)} semalam.
                            </p>
                        ))}
                        <p className="mt-1 text-xs font-semibold text-ink-muted">Sahkan tempahan dengan deposit {formatRM(depositCents)}.</p>
                    </>
                ) : (
                    <p className="text-sm font-semibold text-ink-muted">Pilih malam untuk tengok jumlah harga.</p>
                )}
            </div>

            <Link
                href={bookingHref(selection)}
                className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-gold px-4 py-4 text-[17px] font-extrabold text-ink shadow-[0_8px_18px_-10px_rgba(134,96,28,0.8)] transition-[background-color,transform] duration-150 hover:bg-gold-hover motion-safe:active:scale-[0.98]"
            >
                Tempah Sekarang
                <ArrowRightIcon className="h-5 w-5" />
            </Link>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <Link href="/booking" className="py-1 font-bold text-brand underline-offset-4 hover:underline">
                    Lihat kalendar penuh
                </Link>
                <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 py-1 font-bold text-brand underline-offset-4 hover:underline">
                    <WhatsAppIcon className="h-4 w-4" />
                    Ada soalan?
                </a>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                Deposit RM50 untuk 1 hingga 3 malam (tambah RM50 setiap malam lepas tu). Boleh bayar baki online lebih awal atau pada hari check-in sebelum ambil kunci. Check-in 3 petang, check-out 12 tengah hari.
            </p>
        </section>
    );
}
