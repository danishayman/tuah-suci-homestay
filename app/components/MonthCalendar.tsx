"use client";

import { loadBookedNights } from "@/app/lib/bookedNights";
import { MAX_NIGHTS, todayInMalaysia } from "@/app/lib/pricing";
import { addDaysIso, dayNumber, longDate, monthLabel, monthStartIso, SHORT_DAYS, weekdayIndex } from "@/app/lib/stayDates";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

const MONTH_BUTTON = "flex h-11 w-11 items-center justify-center rounded-full text-brand transition-colors hover:bg-wall disabled:cursor-default disabled:text-ink-faint disabled:hover:bg-transparent";

const subscribeNever = () => () => {};

type Props = {
    /** Called with a free night and the taken nights around it. Leave out for a calendar guests can only look at. */
    onPick?: (night: string, booked: Set<string>) => void;
    isChosen?: (night: string) => boolean;
};

/** Free and taken nights, one month at a time, starting with the current month. */
export default function MonthCalendar({ onPick, isChosen }: Props) {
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

    return (
        <>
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
                    <p className="mt-1 text-ink-muted">Cuba lagi atau WhatsApp kami untuk semak tarikh.</p>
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
                            const chosen = isChosen?.(night) ?? false;
                            const state = past ? "dah lepas" : !booked ? "sedang dimuatkan" : taken ? "Ditempah" : chosen ? "dipilih" : "kosong";
                            const label = `Malam ${longDate(night)}, ${state}`;
                            const look = `flex h-11 w-full items-center justify-center rounded-lg border-[1.5px] text-base font-extrabold tabular-nums transition-colors duration-150 ${
                                past
                                    ? "border-transparent font-semibold text-ink-faint"
                                    : !booked
                                        ? "border-transparent bg-wall text-ink-muted"
                                        : taken
                                            ? "border-booked/30 bg-booked-soft text-booked"
                                            : chosen
                                                ? "border-brand bg-brand text-white"
                                                : "border-line bg-white text-ink"
                            }`;
                            const number = taken ? "line-through decoration-2" : night === today ? "underline decoration-2 underline-offset-4" : "";
                            return (
                                <li
                                    key={night}
                                    style={i === 0 ? { gridColumnStart: weekdayIndex(night) + 1 } : undefined}
                                    aria-current={!onPick && night === today ? "date" : undefined}
                                >
                                    {onPick ? (
                                        <button
                                            type="button"
                                            onClick={() => { if (booked) onPick(night, booked); }}
                                            disabled={past || !booked || taken}
                                            aria-pressed={chosen}
                                            aria-current={night === today ? "date" : undefined}
                                            aria-label={label}
                                            className={`${look} ${past ? "cursor-default" : !booked ? "cursor-wait" : taken ? "cursor-not-allowed" : chosen ? "" : "hover:border-brand"}`}
                                        >
                                            <span className={number}>{dayNumber(night)}</span>
                                        </button>
                                    ) : (
                                        <div className={look}>
                                            <span aria-hidden="true" className={number}>{dayNumber(night)}</span>
                                            <span className="sr-only">{label}</span>
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                    <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-ink-muted" aria-hidden="true">
                        <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-[3px] border-[1.5px] border-field" />Kosong</span>
                        <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-[3px] border border-booked bg-booked-soft" />Ditempah</span>
                        {onPick && <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-[3px] bg-brand" />Dipilih</span>}
                    </div>
                </>
            )}
        </>
    );
}
