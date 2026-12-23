'use client';

import { useState, useTransition } from 'react';
import { nightCount, plural } from '@/app/lib/admin/dates';
import { formatRM, quoteStay, type Pricing } from '@/app/lib/pricing';
import { changeStayAction, showIcAction, type ActionState } from '../../../actions';
import ActionForm from '../../../components/ActionForm';
import { input, label, quietButton, textLink } from '../../../components/styles';

export function RevealIc({ id }: { id: string }) {
    const [ic, setIc] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    const [pending, startTransition] = useTransition();
    if (ic) return <span>{ic}</span>;
    const show = () => startTransition(async () => {
        try {
            const number = await showIcAction(id);
            setIc(number);
            setFailed(!number);
        } catch {
            setFailed(true);
        }
    });
    return <button type="button" onClick={show} disabled={pending} className={`cursor-pointer ${textLink}`}>{pending ? 'Loading' : failed ? 'Could not load, try again' : 'Show number'}</button>;
}

export function ChangeStay({ id, checkIn: initialIn, checkOut: initialOut, totalCents, paidInFull, pricing }: {
    id: string; checkIn: string; checkOut: string; totalCents: number; paidInFull: boolean; pricing: Pricing;
}) {
    const [checkIn, setCheckIn] = useState(initialIn);
    const [checkOut, setCheckOut] = useState(initialOut);
    const [total, setTotal] = useState(String(totalCents / 100));
    const nights = checkIn && checkOut ? nightCount(checkIn, checkOut) : 0;
    const quote = nights > 0 && nights <= 366 ? quoteStay(pricing, checkIn, checkOut) : null;

    return (
        <details className="mt-3 border-t border-line pt-3">
            <summary className="cursor-pointer py-1.5 text-sm font-bold text-brand">Change dates or price</summary>
            <ActionForm action={changeStayAction} submit="Save changes" busy="Saving changes" className="mt-3">
                <input type="hidden" name="id" value={id} />
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label htmlFor="newCheckIn" className={label}>Check-in</label>
                        <input id="newCheckIn" name="checkIn" type="date" required value={checkIn} onChange={(event) => setCheckIn(event.target.value)} className={input} />
                    </div>
                    <div>
                        <label htmlFor="newCheckOut" className={label}>Check-out</label>
                        <input id="newCheckOut" name="checkOut" type="date" required min={checkIn || undefined} value={checkOut} onChange={(event) => setCheckOut(event.target.value)} className={input} />
                    </div>
                </div>
                <label htmlFor="newTotal" className={`mt-3 ${label}`}>Total price (RM)</label>
                <input id="newTotal" name="total" inputMode="decimal" required maxLength={12} readOnly={paidInFull} value={total} onChange={(event) => setTotal(event.target.value)} className={`${input} read-only:bg-cream`} />
                {paidInFull ? (
                    <p className="mt-2 text-sm text-ink-muted">Already paid in full, so the total stays the same.</p>
                ) : quote && Math.round(Number(total) * 100) !== quote.totalCents && (
                    <p className="mt-2 text-sm text-ink-muted">
                        Website price for {plural(nights, 'night')}: {formatRM(quote.totalCents)}.{' '}
                        <button type="button" onClick={() => setTotal(String(quote.totalCents / 100))} className={`cursor-pointer ${textLink}`}>Use this price</button>
                    </p>
                )}
                <p className="mt-2 text-sm text-ink-muted">The guest is not told automatically, so message them about the change.</p>
            </ActionForm>
        </details>
    );
}

const CANCEL_TEXT = {
    cancel: { open: 'Cancel booking', submit: 'Yes, cancel booking', busy: 'Cancelling booking' },
    release: { open: 'Release these dates', submit: 'Yes, release dates', busy: 'Releasing dates' },
    refunded: { open: 'Mark as refunded', submit: 'Yes, it is refunded', busy: 'Saving' },
};

export function ConfirmCancel({ id, action, kind, received, live }: {
    id: string;
    action: (state: ActionState, form: FormData) => Promise<ActionState>;
    kind: keyof typeof CANCEL_TEXT;
    received: string | null;
    live: boolean;
}) {
    const [asking, setAsking] = useState(false);
    const text = CANCEL_TEXT[kind];
    if (!asking) {
        return <div><button type="button" onClick={() => setAsking(true)} className={`${quietButton} text-danger! hover:border-danger!`}>{text.open}</button></div>;
    }
    return (
        <section aria-label={text.open} className="rounded-xl border border-danger/40 bg-white p-4 sm:p-5">
            <p className="text-sm leading-relaxed">
                {kind === 'cancel' && <>This opens the dates to other guests and cannot be undone. {received ? `The ${received} already received stays on record. Any refund is made by you, outside this page.` : ''} The guest is not told automatically.</>}
                {kind === 'release' && <>{live ? 'The guest may be paying right now. ' : ''}This closes their payment page and opens the dates to others.</>}
                {kind === 'refunded' && <>Only do this after sending the refund in the CHIP portal. It does not send any money.</>}
            </p>
            <ActionForm
                action={action} submit={text.submit} busy={text.busy} variant={kind === 'refunded' ? 'primary' : 'danger'}
                extra={<button type="button" onClick={() => setAsking(false)} className={quietButton}>Go back</button>}
            >
                <input type="hidden" name="id" value={id} />
            </ActionForm>
        </section>
    );
}
