'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { CalendarEntry } from '@/app/lib/admin/data';
import { addDaysTo, longDateEn, monthName, nightCount, plural } from '@/app/lib/admin/dates';
import { formatDate } from '@/app/lib/dateFormat';
import { ArrowRightIcon } from '@/app/components/icons';
import { closeNightsAction, reopenNightsAction } from '../../actions';
import ActionForm, { ActionMessage, useAdminAction } from '../../components/ActionForm';
import { dangerButton, input, label, panel, primaryButton, quietButton, sectionTitle } from '../../components/styles';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const KINDS: Record<CalendarEntry['kind'], { name: string; cell: string }> = {
    booking: { name: 'Guest booking', cell: 'border-brand bg-brand text-white' },
    closed: { name: 'Closed by you', cell: 'border-ink bg-ink text-white' },
    calendar: { name: 'From Google Calendar', cell: 'border-on-dark-muted bg-on-dark-muted text-ink' },
    hold: { name: 'Guest is paying', cell: 'border-dashed border-warning bg-white text-warning' },
};

type Range = { first: string; last: string };

export default function CalendarBoard({ today, month, previous, next, days, entries }: {
    today: string; month: string; previous: string; next: string; days: string[]; entries: CalendarEntry[];
}) {
    const [range, setRange] = useState<Range | null>(null);
    const [openId, setOpenId] = useState<string | null>(null);
    const { state, pending, onSubmit } = useAdminAction(async (previousState, form) => {
        const result = await closeNightsAction(previousState, form);
        if (result?.ok) setRange(null);
        return result;
    });

    const entryOn = (night: string) => entries.find((entry) => night >= entry.checkIn && night < entry.checkOut);
    const open = entries.find((entry) => entry.id === openId) ?? null;
    const nights = range && range.last >= range.first ? nightCount(range.first, range.last) + 1 : 0;
    const checkOut = range && nights ? addDaysTo(range.last, 1) : '';

    const tap = (night: string) => {
        const taken = entryOn(night);
        if (taken) {
            setOpenId(taken.id);
            setRange(null);
            return;
        }
        setOpenId(null);
        // One chosen night grows to a range, unless something is already booked in between.
        const extend = range && range.first === range.last && night > range.first
            && !entries.some((entry) => entry.checkIn <= night && entry.checkOut > range.first);
        setRange(extend ? { first: range.first, last: night } : { first: night, last: night });
    };

    const arrow = 'flex h-11 w-11 items-center justify-center rounded-lg text-brand hover:bg-wall';

    return (
        <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section className={`${panel} p-3 sm:p-5`} aria-label={monthName(month)}>
                <div className="flex items-center justify-between">
                    <Link href={`/calendar?month=${previous}`} scroll={false} aria-label={`Show ${monthName(previous)}`} className={arrow}><ArrowRightIcon className="h-5 w-5 rotate-180" /></Link>
                    <h2 className="text-lg font-extrabold" aria-live="polite">{monthName(month)}</h2>
                    <Link href={`/calendar?month=${next}`} scroll={false} aria-label={`Show ${monthName(next)}`} className={arrow}><ArrowRightIcon className="h-5 w-5" /></Link>
                </div>
                <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs font-bold text-ink-muted" aria-hidden="true">
                    {WEEKDAYS.map((day) => <span key={day} className="py-1.5">{day}</span>)}
                </div>
                <div className="grid grid-cols-7 gap-1">
                    {days.map((night) => {
                        const entry = entryOn(night);
                        const chosen = Boolean(range && night >= range.first && night <= range.last);
                        const past = night < today;
                        const outside = !night.startsWith(month);
                        const description = entry ? `${KINDS[entry.kind].name}: ${entry.title}` : chosen ? 'chosen' : past ? 'past' : 'free';
                        return (
                            <button
                                key={night}
                                type="button"
                                onClick={() => tap(night)}
                                disabled={past && !entry}
                                aria-pressed={entry ? entry.id === openId : chosen}
                                aria-label={`${longDateEn(night)}, ${description}`}
                                className={`flex min-h-13 min-w-0 flex-col items-start justify-between rounded-lg border-[1.5px] p-1.5 text-left transition-colors sm:min-h-16 ${
                                    entry ? KINDS[entry.kind].cell
                                        : chosen ? 'border-brand bg-wall text-brand-deep'
                                            : past ? 'border-transparent text-ink-faint' : 'cursor-pointer border-line bg-white hover:border-brand'
                                } ${outside || (past && entry) ? 'opacity-55' : ''} ${entry && entry.id === openId ? 'ring-2 ring-brand ring-offset-2' : ''}`}
                            >
                                <span className={`text-sm font-extrabold tabular-nums ${night === today ? 'underline decoration-2 underline-offset-4' : ''}`}>{Number(night.slice(8))}</span>
                                {entry && (night === entry.checkIn || night === days[0]) && (
                                    <span className="hidden w-full truncate text-xs font-semibold sm:block">{entry.title}</span>
                                )}
                            </button>
                        );
                    })}
                </div>
                <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold text-ink-muted">
                    {Object.values(KINDS).map(({ name, cell }) => (
                        <li key={name} className="flex items-center gap-1.5"><i aria-hidden="true" className={`h-3 w-3 rounded-[3px] border ${cell}`} />{name}</li>
                    ))}
                </ul>
            </section>

            <div className="grid min-w-0 grid-cols-1 gap-5">
                {range && (
                    <section className={`${panel} p-4 sm:p-5`} aria-label="Chosen nights">
                        <h2 className={sectionTitle}>{nights ? `${plural(nights, 'night')} chosen` : 'Choose the nights'}</h2>
                        <form onSubmit={onSubmit} className="mt-3">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label htmlFor="first" className={label}>First night</label>
                                    <input id="first" type="date" name="checkIn" required min={today} value={range.first} onChange={(event) => setRange({ ...range, first: event.target.value })} className={input} />
                                </div>
                                <div>
                                    <label htmlFor="last" className={label}>Last night</label>
                                    <input id="last" type="date" required min={range.first} value={range.last} onChange={(event) => setRange({ ...range, last: event.target.value })} className={input} />
                                </div>
                            </div>
                            <input type="hidden" name="checkOut" value={checkOut} />
                            {checkOut && <p className="mt-2 text-sm text-ink-muted">The house is free again from {formatDate(checkOut)}.</p>}
                            <label htmlFor="note" className={`mt-4 ${label}`}>Reason (optional, only shown to you)</label>
                            <input id="note" name="note" maxLength={60} placeholder="Personal use" className={input} />
                            <div className="mt-4 flex flex-wrap gap-3">
                                <button type="submit" disabled={pending || !nights} className={primaryButton}>{pending ? 'Closing dates' : `Close ${nights === 1 ? 'this night' : 'these nights'}`}</button>
                                <Link href={`/bookings/new?checkIn=${range.first}&checkOut=${checkOut}`} className={quietButton}>Add booking instead</Link>
                            </div>
                            <ActionMessage state={state} />
                            {state?.confirmHold && <button type="submit" name="overHold" value="1" disabled={pending} className={`mt-3 ${dangerButton}`}>Close them anyway</button>}
                        </form>
                    </section>
                )}
                {!range && state?.ok && <ActionMessage state={state} />}

                {open && (
                    <section className={`${panel} p-4 sm:p-5`} aria-label="Chosen entry">
                        <h2 className={`${sectionTitle} break-words`}>{open.title}</h2>
                        <p className="mt-1 text-sm text-ink-muted">{KINDS[open.kind].name}, {formatDate(open.checkIn)} to {formatDate(open.checkOut)}</p>
                        {open.kind === 'booking' || open.kind === 'hold' ? (
                            <Link href={`/bookings/${open.id}`} className={`mt-4 ${primaryButton}`}>Open booking</Link>
                        ) : (
                            <>
                                {open.kind === 'calendar' && (
                                    <>
                                        <p className="mt-3 text-sm text-ink-muted">If this is a guest, add their details to track payments and send receipts.</p>
                                        <Link href={`/bookings/new?${new URLSearchParams({ checkIn: open.checkIn, checkOut: open.checkOut, event: open.id })}`} className={`mt-3 ${primaryButton}`}>Add guest details</Link>
                                    </>
                                )}
                                <ActionForm
                                    key={open.id}
                                    action={reopenNightsAction}
                                    submit={open.kind === 'closed' ? 'Open these dates' : 'Delete entry and open dates'}
                                    busy="Opening dates"
                                    variant="quiet"
                                >
                                    <input type="hidden" name="eventId" value={open.id} />
                                    <input type="hidden" name="checkIn" value={open.checkIn} />
                                    <input type="hidden" name="checkOut" value={open.checkOut} />
                                </ActionForm>
                            </>
                        )}
                    </section>
                )}

                <section>
                    <h2 className={sectionTitle}>Taken dates</h2>
                    {entries.length === 0 ? <p className="mt-2 text-sm text-ink-muted">Every night on this page is free.</p> : (
                        <ul className="mt-2 divide-y divide-line border-y border-line">
                            {entries.map((entry) => (
                                <li key={entry.id}>
                                    <button type="button" onClick={() => { setOpenId(entry.id); setRange(null); }} className="flex w-full cursor-pointer items-center gap-3 py-3 text-left hover:text-brand">
                                        <i aria-hidden="true" className={`h-3 w-3 shrink-0 rounded-[3px] border ${KINDS[entry.kind].cell}`} />
                                        <span className="min-w-0">
                                            <span className="block truncate text-sm font-bold">{entry.title}</span>
                                            <span className="block text-sm text-ink-muted tabular-nums">{formatDate(entry.checkIn)} to {formatDate(entry.checkOut)}</span>
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </div>
    );
}
