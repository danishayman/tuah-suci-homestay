import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAdmin } from '@/app/lib/admin/auth';
import { monthName, plural, timeStamp } from '@/app/lib/admin/dates';
import { loadSales, salesYears, STATUS_NAMES, summariseYear } from '@/app/lib/admin/sales';
import { formatRM, todayInMalaysia } from '@/app/lib/pricing';
import { pageTitle, quietButton, sectionTitle, textLink } from '../../components/styles';
import MoneyChart from './MoneyChart';

export const metadata: Metadata = { title: 'Sales' };

const METHOD_NAMES = { chip: 'Online', cash: 'Cash', transfer: 'Bank transfer' };

function Figure({ name, value, children }: { name: string; value: string; children: React.ReactNode }) {
    return (
        <div className="bg-white px-4 py-4">
            <dt className="text-sm font-semibold text-ink-muted">{name}</dt>
            <dd className="mt-0.5 text-xl font-extrabold">{value}</dd>
            <dd className="mt-0.5 text-sm text-ink-muted">{children}</dd>
        </div>
    );
}

function Breakdown({ title, rows, empty }: { title: string; rows: { name: string; value: string }[]; empty: string }) {
    return (
        <section>
            <h2 className={sectionTitle}>{title}</h2>
            {rows.length === 0 ? <p className="mt-2 text-sm text-ink-muted">{empty}</p> : (
                <dl className="mt-2 divide-y divide-line border-y border-line text-sm">
                    {rows.map(({ name, value }) => (
                        <div key={name} className="flex justify-between gap-4 py-2.5">
                            <dt>{name}</dt>
                            <dd className="font-bold tabular-nums">{value}</dd>
                        </div>
                    ))}
                </dl>
            )}
        </section>
    );
}

export default async function SalesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    await requireAdmin();
    const [params, sales] = await Promise.all([searchParams, loadSales()]);
    const years = salesYears(sales);
    const thisYear = Number(todayInMalaysia().slice(0, 4));
    const year = years.find((item) => String(item) === params.year) ?? thisYear;
    const summary = summariseYear(sales, year);
    const month = summary.months.find((item) => item.month === params.month)?.month ?? null;
    const payments = month ? summary.payments.filter((payment) => payment.paidOn.startsWith(month)) : summary.payments;
    const totalNights = summary.months.reduce((total, item) => total + item.nights, 0);
    const totalDays = summary.months.reduce((total, item) => total + item.days, 0);
    const percent = (nights: number, days: number) => `${Math.round((nights / days) * 100)}%`;

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className={pageTitle}>Sales</h1>
                <nav aria-label="Year" className="flex flex-wrap gap-1">
                    {years.map((item) => (
                        <Link key={item} href={`/sales?year=${item}`} aria-current={item === year ? 'page' : undefined}
                            className={`rounded-lg px-3 py-2.5 text-sm font-bold tabular-nums transition-colors focus-visible:-outline-offset-2 ${item === year ? 'bg-brand text-white' : 'text-ink-muted hover:bg-wall'}`}>
                            {item}
                        </Link>
                    ))}
                </nav>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
                <Figure name={`Received in ${year}`} value={formatRM(summary.received)}>Before refunds and CHIP fees</Figure>
                <Figure name="Still to collect" value={formatRM(summary.due)}>
                    {summary.dueCount > 0
                        ? <Link href="/bookings?show=unpaid" className={textLink}>From {plural(summary.dueCount, 'booking')}, any year</Link>
                        : 'Nobody owes a balance'}
                </Figure>
                <Figure name={`Stays in ${year}`} value={String(summary.stays)}>{plural(totalNights, 'night')} filled</Figure>
                <Figure name="Average per night" value={summary.perNight === null ? 'None yet' : formatRM(summary.perNight)}>Across confirmed stays</Figure>
            </dl>
            {summary.receivedFromCancelled > 0 && (
                <p className="mt-3 text-sm text-ink-muted">
                    {formatRM(summary.receivedFromCancelled)} of the money received came from bookings that are now cancelled or waiting for a refund. Take off anything you have given back.
                </p>
            )}

            <section className="mt-9">
                <h2 className={sectionTitle}>Money received each month</h2>
                {summary.received === 0
                    ? <p className="mt-2 border-y border-line py-8 text-ink-muted">No payments in {year} yet. They appear here as soon as you record one on a booking.</p>
                    : <MoneyChart months={summary.months} selected={month} hrefFor={(value) => `/sales?year=${year}${value === month ? '' : `&month=${value}`}`} />}
                {summary.received > 0 && (
                    <p className="mt-3 text-sm text-ink-muted" role="status">
                        {month
                            ? <><span className="font-bold text-ink">{monthName(month)}: {formatRM(payments.reduce((total, payment) => total + payment.amount, 0))}</span> from {plural(payments.length, 'payment')}. <a href="#payments" className={textLink}>See them</a></>
                            : 'Choose a month to see its payments.'}
                    </p>
                )}
            </section>

            <section className="mt-9">
                <h2 className={sectionTitle}>Month by month</h2>
                <table className="mt-2 w-full text-right text-sm tabular-nums">
                    <thead className="border-b border-line text-ink-muted">
                        <tr>
                            <th scope="col" className="py-2.5 text-left font-semibold">Month</th>
                            <th scope="col" className="py-2.5 pl-2 font-semibold">Stays</th>
                            <th scope="col" className="py-2.5 pl-2 font-semibold">Nights</th>
                            <th scope="col" className="py-2.5 pl-2 font-semibold">Filled</th>
                            <th scope="col" className="py-2.5 pl-2 font-semibold">Received</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                        {summary.months.map((item) => (
                            <tr key={item.month} className={item.nights + item.received + item.stays === 0 ? 'text-ink-muted' : ''}>
                                <th scope="row" className="py-2.5 text-left font-semibold">{monthName(item.month).split(' ')[0]}</th>
                                <td className="pl-2">{item.stays}</td>
                                <td className="pl-2">{item.nights}</td>
                                <td className="pl-2">{percent(item.nights, item.days)}</td>
                                <td className="pl-2">{formatRM(item.received)}</td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot className="border-t-2 border-line font-bold">
                        <tr>
                            <th scope="row" className="py-2.5 text-left">Total</th>
                            <td className="pl-2">{summary.stays}</td>
                            <td className="pl-2">{totalNights}</td>
                            <td className="pl-2">{percent(totalNights, totalDays)}</td>
                            <td className="pl-2">{formatRM(summary.received)}</td>
                        </tr>
                    </tfoot>
                </table>
                <p className="mt-2 text-sm text-ink-muted">Money counts in the month it was paid, and stays in the month they start. Nights you closed for yourself are not counted as filled.</p>
            </section>

            <div className="mt-9 grid gap-9 sm:grid-cols-2 sm:gap-8">
                <Breakdown title="How guests paid" empty={`No payments in ${year} yet.`}
                    rows={summary.methods.map(({ method, amount }) => ({ name: METHOD_NAMES[method], value: formatRM(amount) }))} />
                <Breakdown title="Bookings by status" empty={`No bookings for ${year} yet.`}
                    rows={summary.statuses.map(({ status, count }) => ({ name: STATUS_NAMES[status], value: String(count) }))} />
            </div>

            <section id="payments" className="mt-9 scroll-mt-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <h2 className={sectionTitle}>Payments in {month ? monthName(month) : year}</h2>
                    {month && <Link href={`/sales?year=${year}`} scroll={false} className={`${textLink} py-2 text-sm`}>Show all of {year}</Link>}
                </div>
                {payments.length === 0 ? <p className="mt-2 border-y border-line py-8 text-ink-muted">No payments in {month ? monthName(month) : year}.</p> : (
                    <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
                        {payments.map((payment) => (
                            <li key={`${payment.booking.id}:${payment.kind}`}>
                                <Link href={`/bookings/${payment.booking.id}`} className="flex items-start justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-wall focus-visible:-outline-offset-2">
                                    <span className="min-w-0">
                                        <span className="block truncate font-bold">{payment.booking.guest_name}</span>
                                        <span className="block text-sm text-ink-muted">
                                            {payment.kind}, {METHOD_NAMES[payment.method].toLowerCase()}{payment.receipt && `, ${payment.receipt}`}
                                        </span>
                                        <span className="block text-sm text-ink-muted tabular-nums">{timeStamp(payment.paidAt)}</span>
                                    </span>
                                    <span className="shrink-0 text-right">
                                        <span className="block font-bold tabular-nums">{formatRM(payment.amount)}</span>
                                        {payment.booking.payment_status !== 'paid' && (
                                            <span className="block text-sm font-bold text-danger">{STATUS_NAMES[payment.booking.payment_status]}</span>
                                        )}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className="mt-9">
                <h2 className={sectionTitle}>Download for Excel</h2>
                <p className="mt-0.5 text-sm text-ink-muted">Everything for {year}, for your own records or your accountant.</p>
                <div className="mt-3 flex flex-wrap gap-3">
                    <a href={`/sales/download?list=payments&year=${year}`} download className={quietButton}>Payments {year}</a>
                    <a href={`/sales/download?list=bookings&year=${year}`} download className={quietButton}>Bookings {year}</a>
                </div>
            </section>
        </>
    );
}
