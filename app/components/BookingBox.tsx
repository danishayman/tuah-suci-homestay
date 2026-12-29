"use client";

import HoldNotice from "./HoldNotice";
import Link from "next/link";
import { useEffect, useState } from "react";
import { depositFor, formatRM, MAX_NIGHTS, quoteStay } from "@/app/lib/pricing";
import { addDaysIso, bookingHref, nightsOf, SELECTION_EVENT, shortDate, type Selection } from "@/app/lib/stayDates";
import { ArrowRightIcon, WhatsAppIcon } from "./icons";
import MonthCalendar from "./MonthCalendar";
import { WHATSAPP_URL } from "@/app/lib/content";
import { usePricing } from "./PricingProvider";

export default function BookingBox() {
    const pricing = usePricing();
    // Chosen nights, first and last inclusive. Check-out is the morning after `last`.
    const [first, setFirst] = useState<string | null>(null);
    const [last, setLast] = useState<string | null>(null);

    const selection: Selection | null = first && last ? { checkIn: first, checkOut: addDaysIso(last, 1) } : null;

    useEffect(() => {
        window.dispatchEvent(new CustomEvent(SELECTION_EVENT, { detail: selection }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [first, last]);

    const pick = (night: string, booked: Set<string>) => {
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

            <MonthCalendar onPick={pick} isChosen={inRange} />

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
