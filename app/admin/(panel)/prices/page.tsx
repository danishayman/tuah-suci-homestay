import type { Metadata } from 'next';
import { requireAdmin } from '@/app/lib/admin/auth';
import { loadPrices } from '@/app/lib/admin/data';
import { formatDate } from '@/app/lib/dateFormat';
import { formatRM, todayInMalaysia } from '@/app/lib/pricing';
import { addSpecialRateAction, removeSpecialRateAction, setNightlyRateAction } from '../../actions';
import ActionForm from '../../components/ActionForm';
import { input, label, pageTitle, panel, sectionTitle } from '../../components/styles';

export const metadata: Metadata = { title: 'Prices' };

export default async function PricesPage() {
    await requireAdmin();
    const { nightlyRate, specialRates } = await loadPrices();
    const today = todayInMalaysia();
    return (
        <>
            <h1 className={pageTitle}>Prices</h1>
            <p className="mt-1 max-w-prose text-sm text-ink-muted">Changes show on the website straight away. Bookings already made keep their price.</p>
            <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
                <section className={`${panel} p-4 sm:p-5`}>
                    <h2 className={sectionTitle}>Normal rate</h2>
                    <ActionForm key={nightlyRate} action={setNightlyRateAction} submit="Save rate" busy="Saving rate" className="mt-3">
                        <label htmlFor="normalRate" className={label}>Price per night (RM)</label>
                        <input id="normalRate" name="rate" inputMode="decimal" required maxLength={12} defaultValue={nightlyRate / 100} className={input} />
                    </ActionForm>
                </section>

                <section className={`${panel} p-4 sm:p-5`}>
                    <h2 className={sectionTitle}>Special rates</h2>
                    {specialRates.length === 0 ? (
                        <p className="mt-2 text-sm text-ink-muted">None yet. Add one for Raya, school holidays or a promotion.</p>
                    ) : (
                        <ul className="mt-1 divide-y divide-line">
                            {specialRates.map((rate) => (
                                <li key={rate.id} className="flex flex-wrap items-center justify-between gap-x-4 py-3">
                                    <span className="min-w-0">
                                        <span className="block break-words text-sm font-bold">{rate.label}, {formatRM(rate.nightly_rate)} a night</span>
                                        <span className="block text-sm text-ink-muted tabular-nums">Nights {formatDate(rate.first_night)} to {formatDate(rate.last_night)}</span>
                                    </span>
                                    <ActionForm action={removeSpecialRateAction} submit="Remove" busy="Removing" variant="quiet" className="-mt-4">
                                        <input type="hidden" name="id" value={rate.id} />
                                    </ActionForm>
                                </li>
                            ))}
                        </ul>
                    )}
                    <ActionForm key={specialRates.length} action={addSpecialRateAction} submit="Add special rate" busy="Adding rate" className="mt-4 border-t border-line pt-4">
                        <label htmlFor="rateLabel" className={label}>Name (guests see this)</label>
                        <input id="rateLabel" name="label" required maxLength={60} placeholder="Hari Raya" className={input} />
                        <div className="mt-3 grid grid-cols-2 gap-3">
                            <div>
                                <label htmlFor="firstNight" className={label}>First night</label>
                                <input id="firstNight" name="firstNight" type="date" min={today} required className={input} />
                            </div>
                            <div>
                                <label htmlFor="lastNight" className={label}>Last night</label>
                                <input id="lastNight" name="lastNight" type="date" min={today} required className={input} />
                            </div>
                        </div>
                        <label htmlFor="specialRate" className={`mt-3 ${label}`}>Price per night (RM)</label>
                        <input id="specialRate" name="rate" inputMode="decimal" required maxLength={12} className={input} />
                    </ActionForm>
                </section>
            </div>
        </>
    );
}
