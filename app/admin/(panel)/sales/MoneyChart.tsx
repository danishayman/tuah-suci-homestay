import Link from 'next/link';
import { monthName } from '@/app/lib/admin/dates';
import { formatRM } from '@/app/lib/pricing';

/** The next round number above the tallest bar, split into a few round steps. */
function axisTicks(highest: number): number[] {
    const rough = highest / 3;
    const power = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map((size) => size * power).find((size) => size >= rough)!;
    return Array.from({ length: Math.ceil(highest / step) + 1 }, (_, index) => index * step);
}

/** Money received per month. Each bar picks a month. The month table has every number. */
export default function MoneyChart({ months, selected, hrefFor }: {
    months: { month: string; received: number }[];
    selected: string | null;
    hrefFor: (month: string) => string;
}) {
    const highest = Math.max(...months.map((item) => item.received));
    const ticks = axisTicks(highest);
    const top = ticks[ticks.length - 1];
    return (
        <div className="grid grid-cols-[auto_1fr] gap-x-2 pt-6 text-xs text-ink-muted tabular-nums">
            <div className="relative h-44 text-right sm:h-52" aria-hidden="true">
                {/* Gives the column the width of its longest number. */}
                <span className="invisible">{formatRM(top)}</span>
                {ticks.map((tick) => (
                    <span key={tick} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(tick / top) * 100}%` }}>{formatRM(tick)}</span>
                ))}
            </div>
            <div className="relative h-44 sm:h-52">
                {ticks.map((tick) => (
                    <span key={tick} aria-hidden="true" className={`absolute inset-x-0 border-t ${tick === 0 ? 'border-field' : 'border-line'}`} style={{ bottom: `${(tick / top) * 100}%` }} />
                ))}
                <ul className="absolute inset-0 grid grid-cols-12">
                    {months.map(({ month, received }, index) => {
                        const height = `${(received / top) * 100}%`;
                        const side = index < 2 ? 'left-0' : index > 9 ? 'right-0' : 'left-1/2 -translate-x-1/2';
                        return (
                            <li key={month}>
                                <Link
                                    href={hrefFor(month)}
                                    scroll={false}
                                    aria-current={month === selected ? 'true' : undefined}
                                    aria-label={`${monthName(month)}, ${formatRM(received)} received`}
                                    className="group relative block h-full focus-visible:-outline-offset-2"
                                >
                                    <span className={`absolute bottom-0 left-1/2 w-3/5 max-w-6 -translate-x-1/2 rounded-t transition-colors group-hover:bg-brand-deep ${selected && month !== selected ? 'bg-[color-mix(in_srgb,var(--color-brand)_45%,white)]' : 'bg-brand'}`} style={{ height }} />
                                    <span className={`pointer-events-none absolute z-10 mb-1 hidden whitespace-nowrap rounded-md bg-ink px-2 py-1 font-semibold text-white group-hover:block group-focus-visible:block ${side}`} style={{ bottom: height }}>
                                        {formatRM(received)}
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </div>
            <span />
            <div className="mt-2 grid grid-cols-12 text-center" aria-hidden="true">
                {months.map(({ month }) => {
                    const name = monthName(month).slice(0, 3);
                    return (
                        <span key={month} className={month === selected ? 'font-bold text-ink' : ''}>
                            <span className="sm:hidden">{name[0]}</span><span className="hidden sm:inline">{name}</span>
                        </span>
                    );
                })}
            </div>
        </div>
    );
}
