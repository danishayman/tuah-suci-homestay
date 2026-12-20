"use client";

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { shortDate } from '@/app/lib/stayDates';
import { bookingStatusPath } from '@/app/lib/site';

export type ActiveHold = {
    id: string;
    expires: string;
    serverNow: number;
    start: string;
    end: string;
    url: string;
};

export default function HoldNotice({ initial }: { initial?: ActiveHold }) {
    const router = useRouter();
    const [hold, setHold] = useState<ActiveHold | null>(null);
    const [seconds, setSeconds] = useState<number | null>(null);
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (initial) return;
        let stopped = false;
        async function refresh() {
            try {
                const response = await fetch('/api/booking-status?current=1', { cache: 'no-store' });
                if (response.ok) {
                    const active = await response.json();
                    if (!stopped) setHold(active);
                }
            } catch {
                // Availability and checkout can still work if recovery is offline.
            }
        }
        refresh();
        window.addEventListener('pageshow', refresh);
        window.addEventListener('focus', refresh);
        return () => {
            stopped = true;
            window.removeEventListener('pageshow', refresh);
            window.removeEventListener('focus', refresh);
        };
    }, [initial]);

    useEffect(() => {
        const active = initial ?? hold;
        if (!active) return;
        const deadline = Date.now() + Date.parse(active.expires) - active.serverNow;
        function tick() {
            const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
            setSeconds(left);
            if (!left) {
                clearInterval(timer);
                if (initial) window.location.reload();
                else window.dispatchEvent(new Event('tuah:hold-ended'));
            }
        }
        const timer = setInterval(tick, 1000);
        tick();
        return () => clearInterval(timer);
    }, [initial, hold]);

    const active = initial ?? hold;
    if (!active || !seconds) return null;

    async function cancel(id: string) {
        if (!window.confirm('Nak batalkan tempahan sementara dan lepaskan tarikh ni?')) return;
        setBusy(true);
        try {
            const response = await fetch('/api/booking-status', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'cancel', id }),
            });
            if (!response.ok) throw new Error();
            setHold(null);
            window.dispatchEvent(new Event('tuah:hold-ended'));
            router.replace('/booking');
        } catch {
            setFailed(true);
            setBusy(false);
        }
    }

    return (
        <aside className="mb-5 rounded-xl border border-brand bg-white p-4 text-sm text-ink">
            <p className="font-bold">Tarikh disimpan sementara · {shortDate(active.start)} – {shortDate(active.end)}</p>
            <p className="mt-1">Masa untuk bayar deposit <strong role="timer" className="tabular-nums">
                {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
            </strong></p>
            {failed && <p role="alert" className="mt-2 text-danger">Kami belum dapat sahkan pembatalan. Semak status bayaran dulu.</p>}
            <div className="mt-3 flex flex-wrap items-center gap-3">
                {!busy && !failed && <a className="rounded-lg bg-gold px-4 py-2 font-bold" href={active.url}>Sambung Bayar</a>}
                <a className="underline" href={bookingStatusPath(active.id)}>Semak status</a>
                <button type="button" className="underline" disabled={busy} onClick={() => cancel(active.id)}>
                    {busy ? 'Sedang membatalkan…' : 'Batalkan tempahan sementara'}
                </button>
            </div>
        </aside>
    );
}
