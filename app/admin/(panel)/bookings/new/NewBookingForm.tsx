'use client';

import { useState } from 'react';
import { nightCount, plural } from '@/app/lib/admin/dates';
import { depositFor, formatRM, MAX_GUESTS, quoteStay, type Pricing } from '@/app/lib/pricing';
import { addBookingAction } from '../../../actions';
import ActionForm from '../../../components/ActionForm';
import { input, label, panel, sectionTitle } from '../../../components/styles';

export default function NewBookingForm({ pricing, checkIn: initialIn, checkOut: initialOut, replaces }: {
    pricing: Pricing; checkIn: string; checkOut: string; replaces: { id: string; title: string } | null;
}) {
    const [checkIn, setCheckIn] = useState(initialIn);
    const [checkOut, setCheckOut] = useState(initialOut);
    // Follows the website price until someone types a different total.
    const [typedTotal, setTypedTotal] = useState<string | null>(null);
    const [paid, setPaid] = useState('');

    const nights = checkIn && checkOut ? nightCount(checkIn, checkOut) : 0;
    const quote = nights > 0 && nights <= 366 ? quoteStay(pricing, checkIn, checkOut) : null;
    const total = typedTotal ?? (quote ? String(quote.totalCents / 100) : '');

    return (
        <ActionForm action={addBookingAction} submit="Save booking" busy="Saving booking" className={`mt-5 max-w-2xl ${panel} p-4 sm:p-6`}>
            {replaces && (
                <p className="mb-5 rounded-lg bg-wall px-3 py-2.5 text-sm">
                    This replaces the Google Calendar entry <strong>{replaces.title}</strong>.
                    <input type="hidden" name="replaceEventId" value={replaces.id} />
                </p>
            )}
            <fieldset>
                <legend className={sectionTitle}>Stay</legend>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-4">
                    <div>
                        <label htmlFor="checkIn" className={label}>Check-in</label>
                        <input id="checkIn" name="checkIn" type="date" required value={checkIn} onChange={(event) => setCheckIn(event.target.value)} className={input} />
                    </div>
                    <div>
                        <label htmlFor="checkOut" className={label}>Check-out</label>
                        <input id="checkOut" name="checkOut" type="date" required min={checkIn || undefined} value={checkOut} onChange={(event) => setCheckOut(event.target.value)} className={input} />
                    </div>
                </div>
                {nights > 0 && <p className="mt-2 text-sm text-ink-muted">{plural(nights, 'night')}</p>}
            </fieldset>

            <fieldset className="mt-8">
                <legend className={sectionTitle}>Guest</legend>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor="guestName" className={label}>Name</label>
                        <input id="guestName" name="guestName" required maxLength={100} autoComplete="off" className={input} />
                    </div>
                    <div>
                        <label htmlFor="guestPhone" className={label}>Phone</label>
                        <input id="guestPhone" name="guestPhone" type="tel" required maxLength={20} autoComplete="off" className={input} />
                    </div>
                    <div>
                        <label htmlFor="guestCount" className={label}>Number of guests</label>
                        <input id="guestCount" name="guestCount" type="number" inputMode="numeric" min={1} max={MAX_GUESTS} required defaultValue={1} className={input} />
                    </div>
                    <div>
                        <label htmlFor="guestIc" className={label}>IC or passport number (optional)</label>
                        <input id="guestIc" name="guestIc" maxLength={20} autoComplete="off" className={input} />
                    </div>
                    <div className="sm:col-span-2">
                        <label htmlFor="guestEmail" className={label}>Email (optional, receipts are sent here)</label>
                        <input id="guestEmail" name="guestEmail" type="email" maxLength={254} autoComplete="off" className={input} />
                    </div>
                </div>
            </fieldset>

            <fieldset className="mt-8">
                <legend className={sectionTitle}>Payment</legend>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor="total" className={label}>Total price (RM)</label>
                        <input id="total" name="total" inputMode="decimal" required maxLength={12} value={total} onChange={(event) => setTypedTotal(event.target.value)} className={input} />
                        {quote && <p className="mt-1.5 text-sm text-ink-muted">Website price: {formatRM(quote.totalCents)}</p>}
                    </div>
                    <div>
                        <label htmlFor="paid" className={label}>Already received (RM)</label>
                        <input id="paid" name="paid" inputMode="decimal" maxLength={12} placeholder="0" value={paid} onChange={(event) => setPaid(event.target.value)} className={input} />
                        {quote && <p className="mt-1.5 text-sm text-ink-muted">Usual deposit: {formatRM(depositFor(quote.nights, quote.totalCents))}</p>}
                    </div>
                    {Number(paid) > 0 && (
                        <div>
                            <label htmlFor="method" className={label}>Paid by</label>
                            <select id="method" name="method" defaultValue="transfer" className={input}>
                                <option value="transfer">Bank transfer</option>
                                <option value="cash">Cash</option>
                            </select>
                        </div>
                    )}
                </div>
                {Number(paid) > 0 && <p className="mt-3 text-sm text-ink-muted">Saving also issues the invoice and a numbered receipt.</p>}
            </fieldset>

            <div className="mt-8">
                <label htmlFor="note" className={label}>Private note (optional)</label>
                <textarea id="note" name="note" rows={2} maxLength={1000} className={input} />
            </div>
        </ActionForm>
    );
}
