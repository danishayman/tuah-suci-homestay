"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatRM, quoteStay } from "@/app/lib/pricing";
import { bookingHref, nightsOf, SELECTION_EVENT, shortDate, type Selection } from "@/app/lib/stayDates";
import { WHATSAPP_URL } from "@/app/lib/content";
import { WhatsAppIcon } from "./icons";
import { usePricing } from "./PricingProvider";

/** Phones only: price and the booking button stay at the bottom of the screen the whole visit. */
export default function MobileBookingBar() {
    const pricing = usePricing();
    const [selection, setSelection] = useState<Selection | null>(null);

    useEffect(() => {
        const follow = (event: Event) => setSelection((event as CustomEvent<Selection | null>).detail);
        window.addEventListener(SELECTION_EVENT, follow);
        return () => window.removeEventListener(SELECTION_EVENT, follow);
    }, []);

    const nights = selection ? nightsOf(selection) : 0;

    return (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-10px_30px_-20px_rgba(34,41,46,0.5)] lg:hidden">
            <div className="mx-auto flex max-w-xl items-center gap-2.5">
                <div className="grow leading-tight" aria-live="polite">
                    {selection ? (
                        <>
                            <p className="whitespace-nowrap text-sm font-extrabold text-ink">
                                {shortDate(selection.checkIn)} – {shortDate(selection.checkOut)}
                            </p>
                            <p className="whitespace-nowrap text-xs font-semibold text-ink-muted">
                                {nights} malam · {formatRM(quoteStay(pricing, selection.checkIn, selection.checkOut).totalCents)}
                            </p>
                        </>
                    ) : (
                        <>
                            <p className="whitespace-nowrap text-xs font-semibold text-ink-muted">
                                <span className="font-playfair text-lg font-extrabold text-ink">{formatRM(pricing.nightlyRate)}</span> / malam
                            </p>
                            <p className="whitespace-nowrap text-xs font-semibold text-ink-muted">Deposit dari RM50</p>
                        </>
                    )}
                </div>
                {!selection && (
                <a
                    href={WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Tanya di WhatsApp"
                    className="flex h-12 w-11 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-line text-brand transition-colors hover:bg-wall"
                >
                    <WhatsAppIcon className="h-5 w-5" />
                </a>
                )}
                <Link
                    href={bookingHref(selection)}
                    className="flex min-h-12 items-center justify-center rounded-xl bg-gold px-2 text-center text-sm leading-tight font-extrabold text-ink transition-colors hover:bg-gold-hover min-[400px]:px-4 min-[400px]:text-[15px]"
                >
                    Tempah Sekarang
                </Link>
            </div>
        </div>
    );
}
