"use client";

import HoldNotice from '@/app/components/HoldNotice';
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { depositFor, formatRM, PRICE_PER_NIGHT_CENTS, todayInMalaysia } from "@/app/lib/pricing";
import {
    addDaysIso, bookingHref, dayNumber, dayShort, longDate, nightsOf, SELECTION_EVENT, shortDate, type Selection,
} from "@/app/lib/stayDates";
import { ArrowRightIcon, WhatsAppIcon } from "./icons";
import { WHATSAPP_URL } from "@/app/lib/content";

const STRIP_NIGHTS = 14;

type GoogleEvent = { start: { dateTime?: string; date?: string }; end: { dateTime?: string; date?: string } };
type BookedRange = { checkIn: string; checkOut: string };

async function fetchJson(url: string) {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error(`${url} responded ${response.status}`);
    return response.json();
}

const isoOf = (value: string) => value.slice(0, 10);

/** Every night from `from` (inclusive) to `to` (exclusive) that someone already holds. */
async function loadBookedNights(from: string, to: string): Promise<Set<string>> {
    const [calendar, bookings] = await Promise.all([
        fetchJson(`/api/calendar-events?timeMin=${from}T00:00:00%2B08:00&timeMax=${to}T00:00:00%2B08:00`),
        fetchJson(`/api/check-availability?checkIn=${from}&checkOut=${to}`),
    ]);
    const ranges: BookedRange[] = [
        ...(calendar.events ?? []).map((e: GoogleEvent) => ({
            checkIn: isoOf(e.start.date ?? e.start.dateTime ?? ""),
            checkOut: isoOf(e.end.date ?? e.end.dateTime ?? ""),
        })),
        ...(bookings.conflictingBookings ?? []),
    ];
    const booked = new Set<string>();
    for (let night = from; night < to; night = addDaysIso(night, 1)) {
        if (ranges.some((r) => r.checkIn && night >= r.checkIn && night < r.checkOut)) booked.add(night);
    }
    return booked;
}

const subscribeNever = () => () => {};

export default function BookingBox() {
    // The page is built ahead of time, so "today" comes from the visitor's clock (null while prerendering).
    const today = useSyncExternalStore(subscribeNever, todayInMalaysia, () => null);
    const nights = useMemo(
        () => (today ? Array.from({ length: STRIP_NIGHTS }, (_, i) => addDaysIso(today, i)) : []),
        [today],
    );
    const [booked, setBooked] = useState<Set<string> | null>(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        const refresh = () => setAttempt(n => n + 1);
        window.addEventListener('tuah:hold-ended', refresh);
        return () => window.removeEventListener('tuah:hold-ended', refresh);
    }, []);

    // Chosen nights, first and last inclusive. Check-out is the morning after `last`.
    const [first, setFirst] = useState<string | null>(null);
    const [last, setLast] = useState<string | null>(null);

    useEffect(() => {
        if (!today) return;
        let cancelled = false;
        loadBookedNights(today, addDaysIso(today, STRIP_NIGHTS))
            .then((set) => { if (!cancelled) setBooked(set); })
            .catch(() => { if (!cancelled) setFailed(true); });
        return () => { cancelled = true; };
    }, [today, attempt]);

    const selection: Selection | null = first && last ? { checkIn: first, checkOut: addDaysIso(last, 1) } : null;

    useEffect(() => {
        window.dispatchEvent(new CustomEvent(SELECTION_EVENT, { detail: selection }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [first, last]);

    const pick = (night: string) => {
        if (!booked || booked.has(night)) return;
        // A single chosen night grows to a range; anything else starts over.
        if (first && last && first === last && night > first) {
            const crossesBooked = nights.some((n) => n > first && n < night && booked.has(n));
            if (!crossesBooked) {
                setLast(night);
                return;
            }
        }
        setFirst(night);
        setLast(night);
    };

    const count = selection ? nightsOf(selection) : 0;
    const totalCents = count * PRICE_PER_NIGHT_CENTS;
    const depositCents = depositFor(count, totalCents);
    const inRange = (night: string) => Boolean(first && last && night >= first && night <= last);

    return (
        <section id="tempah" aria-labelledby="tempah-heading" className="scroll-mt-20 rounded-2xl border border-line bg-white p-4 shadow-[0_14px_40px_-24px_rgba(34,41,46,0.45)] sm:p-5">
            <HoldNotice />
            <p className="text-sm font-semibold text-ink-muted">
                <span className="font-playfair text-[26px] font-extrabold text-ink">{formatRM(PRICE_PER_NIGHT_CENTS)}</span> / malam · satu rumah
            </p>
            <h2 id="tempah-heading" className="mt-3 text-base font-extrabold text-ink">Check tarikh kosong</h2>
            <p className="mt-0.5 min-h-4 text-xs font-semibold text-ink-muted">
                {today && <>{shortDate(nights[0])} – {shortDate(nights[nights.length - 1])} · tap malam yang anda nak</>}
            </p>

            {failed ? (
                <div role="alert" className="mt-3 rounded-xl bg-cream px-4 py-4 text-sm">
                    <p className="font-semibold text-ink">Tak dapat load tarikh sekarang.</p>
                    <p className="mt-1 text-ink-muted">Anda masih boleh tempah terus, atau cuba lagi.</p>
                    <button
                        type="button"
                        onClick={() => {
                            setFailed(false);
                            setAttempt((a) => a + 1);
                        }}
                        className="mt-3 rounded-lg border-2 border-brand px-4 py-2 text-sm font-bold text-brand transition-colors hover:bg-brand hover:text-white"
                    >
                        Cuba lagi
                    </button>
                </div>
            ) : (
                <ul className="mt-3 grid grid-cols-7 gap-1.5" aria-label="Malam dalam dua minggu akan datang" aria-busy={!booked}>
                    {!today && Array.from({ length: STRIP_NIGHTS }, (_, i) => (
                        <li key={i} aria-hidden="true" className="h-[50px] animate-pulse rounded-lg bg-wall motion-reduce:animate-none" />
                    ))}
                    {nights.map((night) => {
                        const taken = booked?.has(night) ?? false;
                        const chosen = inRange(night);
                        const state = !booked ? "sedang dimuatkan" : taken ? "Booked" : chosen ? "dipilih" : "kosong";
                        return (
                            <li key={night}>
                                <button
                                    type="button"
                                    onClick={() => pick(night)}
                                    disabled={!booked || taken}
                                    aria-pressed={chosen}
                                    aria-label={`Malam ${longDate(night)}, ${state}`}
                                    className={`flex w-full flex-col items-center rounded-lg border-[1.5px] py-1.5 leading-tight tabular-nums transition-colors duration-150 ${
                                        !booked
                                            ? "cursor-wait border-transparent bg-wall text-ink-muted"
                                            : taken
                                                ? "cursor-not-allowed border-transparent bg-[#E9EDEF] text-ink-faint"
                                                : chosen
                                                    ? "border-brand bg-brand text-white"
                                                    : "border-line bg-white text-ink hover:border-brand"
                                    }`}
                                >
                                    <span className={`text-[10px] font-bold uppercase ${chosen ? "text-white/85" : taken || !booked ? "" : "text-ink-muted"}`}>{dayShort(night)}</span>
                                    <span className={`text-base font-extrabold ${taken ? "line-through" : ""}`}>{dayNumber(night)}</span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}

            {!failed && (
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-ink-muted" aria-hidden="true">
                    <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-[3px] border-[1.5px] border-field" />Kosong</span>
                    <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-[3px] bg-[#E9EDEF]" />Booked</span>
                    <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-[3px] bg-brand" />Pilihan anda</span>
                </div>
            )}

            <div className="mt-4 border-t border-line pt-3" aria-live="polite">
                {selection ? (
                    <>
                        <div className="flex justify-between text-sm font-semibold text-ink-muted">
                            <span>{shortDate(selection.checkIn)} – {shortDate(selection.checkOut)} · {count} malam</span>
                            <span className="font-extrabold text-ink">{formatRM(totalCents)}</span>
                        </div>
                        <p className="mt-1 text-xs font-semibold text-ink-muted">Bayar deposit {formatRM(depositCents)} je hari ni untuk lock tarikh.</p>
                    </>
                ) : (
                    <p className="text-sm font-semibold text-ink-muted">Pilih malam di atas, atau pilih tarikh lain dalam kalendar penuh.</p>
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
                    Tengok kalendar penuh
                </Link>
                <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 py-1 font-bold text-brand underline-offset-4 hover:underline">
                    <WhatsAppIcon className="h-4 w-4" />
                    Ada soalan?
                </a>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                Deposit RM50 untuk 1 hingga 3 malam (tambah RM50 setiap malam lepas tu). Baki bayar online masa check-in. Check-in 3 PM, check-out 12 PM.
            </p>
        </section>
    );
}
