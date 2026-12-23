"use client";

import { loadBookedNights } from "@/app/lib/bookedNights";
import HoldNotice from "./HoldNotice";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { depositFor, formatRM, quoteStay, todayInMalaysia } from "@/app/lib/pricing";
import {
    addDaysIso, bookingHref, dayNumber, dayShort, longDate, nightsOf, SELECTION_EVENT, shortDate, type Selection,
} from "@/app/lib/stayDates";
import { ArrowRightIcon, WhatsAppIcon } from "./icons";
import { WHATSAPP_URL } from "@/app/lib/content";
import { usePricing } from "./PricingProvider";

const STRIP_NIGHTS = 28;

const subscribeNever = () => () => {};

export default function BookingBox() {
    const pricing = usePricing();
    // The page is built ahead of time, so "today" comes from the visitor's clock (null while prerendering).
    const today = useSyncExternalStore(subscribeNever, todayInMalaysia, () => null);
    const nights = useMemo(
        () => (today ? Array.from({ length: STRIP_NIGHTS }, (_, i) => addDaysIso(today, i)) : []),
        [today],
    );
    const [booked, setBooked] = useState<Set<string> | null>(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    // Chosen nights, first and last inclusive. Check-out is the morning after `last`.
    const [first, setFirst] = useState<string | null>(null);
    const [last, setLast] = useState<string | null>(null);

    useEffect(() => {
        const refresh = () => setAttempt(n => n + 1);
        window.addEventListener('tuah:hold-ended', refresh);
        return () => window.removeEventListener('tuah:hold-ended', refresh);
    }, []);

    useEffect(() => {
        if (!today) return;
        let cancelled = false;
        loadBookedNights(today, addDaysIso(today, STRIP_NIGHTS + 1))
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
            <p className="mt-0.5 min-h-4 text-xs font-semibold text-ink-muted">
                {today && <>{shortDate(nights[0])} – {shortDate(nights[nights.length - 1])} · pilih malam untuk menginap</>}
            </p>

            {failed ? (
                <div role="alert" className="mt-3 rounded-xl bg-cream px-4 py-4 text-sm">
                    <p className="font-semibold text-ink">Kalendar tak dapat dipaparkan sekarang.</p>
                    <p className="mt-1 text-ink-muted">Cuba lagi atau buka kalendar penuh.</p>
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
                        const state = !booked ? "sedang dimuatkan" : taken ? "Ditempah" : chosen ? "dipilih" : "kosong";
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
                                                ? "cursor-not-allowed border-booked/30 bg-booked-soft text-booked"
                                                : chosen
                                                    ? "border-brand bg-brand text-white"
                                                    : "border-line bg-white text-ink hover:border-brand"
                                    }`}
                                >
                                    <span className={`text-[10px] font-bold uppercase ${chosen ? "text-white/85" : taken || !booked ? "" : "text-ink-muted"}`}>{dayShort(night)}</span>
                                    <span className={`text-base font-extrabold ${taken ? "line-through decoration-2" : ""}`}>{dayNumber(night)}</span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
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
                    <p className="text-sm font-semibold text-ink-muted">Nak tarikh lain? Buka kalendar penuh untuk pilih bulan dan tarikh.</p>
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
