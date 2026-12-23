import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { WhatsAppIcon } from '@/app/components/icons';
import { requireAdmin } from '@/app/lib/admin/auth';
import { isLiveHold, loadActivity, loadBooking } from '@/app/lib/admin/data';
import { plural, timeStamp } from '@/app/lib/admin/dates';
import { formatDate } from '@/app/lib/dateFormat';
import { toWhatsAppNumber } from '@/app/lib/notify';
import { balanceDue, formatRM } from '@/app/lib/pricing';
import { getPricing } from '@/app/lib/prices';
import { getReceipts } from '@/app/lib/receipts';
import { normalizeBookingId } from '@/app/lib/site';
import { cancelBookingAction, recordPaymentAction, saveNoteAction } from '../../../actions';
import ActionForm from '../../../components/ActionForm';
import { BookingStatus } from '../../../components/BookingRow';
import { input, label, pageTitle, panel, quietButton, sectionTitle, textLink } from '../../../components/styles';
import { ChangeStay, ConfirmCancel, RevealIc } from './BookingTools';

export const metadata: Metadata = { title: 'Booking' };

const METHODS = { chip: 'online', cash: 'cash', transfer: 'bank transfer' } as const;

function Row({ term, children }: { term: string; children: React.ReactNode }) {
    return (
        <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="shrink-0 text-sm text-ink-muted">{term}</dt>
            <dd className="min-w-0 break-words text-right text-sm font-semibold tabular-nums">{children}</dd>
        </div>
    );
}

export default async function BookingPage({ params, searchParams }: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ added?: string; calendar?: string }>;
}) {
    await requireAdmin();
    const id = normalizeBookingId((await params).id);
    const loaded = id ? await loadBooking(id) : null;
    if (!id || !loaded) notFound();
    const { booking, hasIc } = loaded;
    const [receipts, activity, pricing, query] = await Promise.all([getReceipts(id), loadActivity(id), getPricing(), searchParams]);

    const confirmed = booking.payment_status === 'paid';
    const unpaid = confirmed && booking.balance_status === 'unpaid';
    const nothingPaid = booking.deposit_amount === 0;
    const received = receipts.reduce((sum, receipt) => sum + receipt.amount, 0);
    const whatsApp = toWhatsAppNumber(booking.guest_phone);
    const documentLink = (number: string) => `/bookings/${id}/document?no=${encodeURIComponent(number)}`;

    return (
        <>
            <p className="text-sm"><Link href="/bookings" className={textLink}>All bookings</Link></p>
            {query.added && confirmed && (
                <p role="status" className="mt-3 rounded-lg bg-wall px-3 py-2.5 text-sm font-semibold text-success">Booking saved. These dates are now closed on the website.</p>
            )}
            {query.calendar === 'failed' && (
                <p role="alert" className="mt-3 rounded-lg bg-booked-soft px-3 py-2.5 text-sm font-semibold text-danger">Google Calendar could not be updated. Add this stay there by hand.</p>
            )}
            <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <h1 className={`${pageTitle} break-words`}>{booking.guest_name}</h1>
                    <p className="mt-1"><BookingStatus booking={booking} />{booking.is_test && <span className="ml-3 text-sm text-ink-muted">Test booking</span>}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                    {whatsApp && <a href={`https://wa.me/${whatsApp}`} target="_blank" rel="noopener noreferrer" className={quietButton}><WhatsAppIcon className="h-4 w-4 text-brand" />WhatsApp</a>}
                    <a href={`tel:${booking.guest_phone.replace(/[^\d+]/g, '')}`} className={quietButton}>Call</a>
                </div>
            </div>

            <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
                <div className="grid min-w-0 grid-cols-1 gap-5">
                    <section className={`${panel} p-4 sm:p-5`}>
                        <h2 className={sectionTitle}>Stay</h2>
                        <dl className="mt-1 divide-y divide-line">
                            <Row term="Check-in">{formatDate(booking.check_in)}</Row>
                            <Row term="Check-out">{formatDate(booking.check_out)}</Row>
                            <Row term="Length">{plural(booking.total_nights, 'night')}</Row>
                            <Row term="Guests">{booking.guest_count}</Row>
                        </dl>
                        {confirmed && (
                            <ChangeStay
                                key={`${booking.check_in}${booking.check_out}${booking.total_amount}`}
                                id={id} checkIn={booking.check_in} checkOut={booking.check_out} totalCents={booking.total_amount}
                                paidInFull={booking.balance_status === 'paid'} pricing={pricing}
                            />
                        )}
                    </section>

                    <section className={`${panel} p-4 sm:p-5`}>
                        <h2 className={sectionTitle}>Guest</h2>
                        <dl className="mt-1 divide-y divide-line">
                            <Row term="Phone">{booking.guest_phone}</Row>
                            <Row term="Email">{booking.guest_email ?? 'Not given'}</Row>
                            <Row term="IC or passport">{hasIc ? <RevealIc id={id} /> : 'Not given'}</Row>
                            <Row term="Booked through">{booking.source === 'whatsapp' ? 'WhatsApp' : 'Website'}</Row>
                            <Row term="Booked on">{timeStamp(booking.created_at)}</Row>
                        </dl>
                    </section>
                </div>

                <div className="grid min-w-0 grid-cols-1 gap-5">
                    <section className={`${panel} p-4 sm:p-5`}>
                        <h2 className={sectionTitle}>Payment</h2>
                        <dl className="mt-1 divide-y divide-line">
                            <Row term="Total">{formatRM(booking.total_amount)}</Row>
                            {booking.paid_at && !nothingPaid && (
                                <Row term={booking.deposit_amount >= booking.total_amount ? 'Full payment' : 'Deposit'}>{formatRM(booking.deposit_amount)}, {METHODS[booking.deposit_method]}, {timeStamp(booking.paid_at)}</Row>
                            )}
                            {booking.balance_paid_at && (
                                <Row term="Balance">{formatRM(balanceDue(booking))}, {METHODS[booking.balance_method]}, {timeStamp(booking.balance_paid_at)}</Row>
                            )}
                            {unpaid && <Row term="Still to pay">{formatRM(balanceDue(booking))}</Row>}
                        </dl>
                        {booking.invoice_no && (
                            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3 text-sm">
                                <li><a href={documentLink(booking.invoice_no)} className={`inline-block py-1.5 ${textLink}`}>Invoice {booking.invoice_no}</a></li>
                                {receipts.map((receipt) => (
                                    <li key={receipt.receipt_no}><a href={documentLink(receipt.receipt_no)} className={`inline-block py-1.5 ${textLink}`}>Receipt {receipt.receipt_no}</a></li>
                                ))}
                            </ul>
                        )}
                        {unpaid && (
                            <details className="mt-3 border-t border-line pt-3">
                                <summary className="cursor-pointer py-1.5 text-sm font-bold text-brand">Record cash or transfer</summary>
                                <ActionForm key={`${booking.deposit_amount}-${booking.total_amount}`} action={recordPaymentAction} submit="Record payment" busy="Recording payment" className="mt-3">
                                    <input type="hidden" name="id" value={id} />
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label htmlFor="amount" className={label}>Amount (RM)</label>
                                            <input id="amount" name="amount" inputMode="decimal" required maxLength={12} readOnly={!nothingPaid} defaultValue={balanceDue(booking) / 100} className={`${input} read-only:bg-cream`} />
                                        </div>
                                        <div>
                                            <label htmlFor="method" className={label}>Paid by</label>
                                            <select id="method" name="method" defaultValue="cash" className={input}>
                                                <option value="cash">Cash</option>
                                                <option value="transfer">Bank transfer</option>
                                            </select>
                                        </div>
                                    </div>
                                    <p className="mt-2 text-sm text-ink-muted">
                                        {nothingPaid ? 'Enter a deposit or the full amount.' : 'This settles the whole balance.'} It issues a numbered receipt{booking.guest_email ? ' and emails it to the guest' : ''}, and cannot be undone here.
                                    </p>
                                </ActionForm>
                            </details>
                        )}
                    </section>

                    <section className={`${panel} p-4 sm:p-5`}>
                        <h2 className={sectionTitle}>Private note</h2>
                        <ActionForm key={booking.admin_note} action={saveNoteAction} submit="Save note" busy="Saving note" variant="quiet" className="mt-3">
                            <input type="hidden" name="id" value={id} />
                            <label htmlFor="note" className="sr-only">Private note</label>
                            <textarea id="note" name="note" rows={3} maxLength={1000} defaultValue={booking.admin_note ?? ''} placeholder="Only you and your family see this." className={input} />
                        </ActionForm>
                    </section>

                    {(confirmed || booking.payment_status === 'refund_needed' || booking.payment_status === 'pending') && (
                        <ConfirmCancel
                            id={id}
                            action={cancelBookingAction}
                            kind={booking.payment_status === 'refund_needed' ? 'refunded' : confirmed ? 'cancel' : 'release'}
                            received={received > 0 ? formatRM(received) : null}
                            live={isLiveHold(booking)}
                        />
                    )}
                </div>
            </div>

            {activity.length > 0 && (
                <section className="mt-8">
                    <h2 className={sectionTitle}>History</h2>
                    <ul className="mt-2 divide-y divide-line border-y border-line text-sm">
                        {activity.map((item) => (
                            <li key={item.id} className="py-2.5"><span className="font-semibold">{item.summary}</span><span className="block break-all text-ink-muted">{timeStamp(item.created_at)}, {item.email}</span></li>
                        ))}
                    </ul>
                </section>
            )}
        </>
    );
}
