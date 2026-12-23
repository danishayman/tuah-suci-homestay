// The admin pages' shared look. Gold stays reserved for the guest booking button (DESIGN.md).
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition-colors disabled:cursor-wait disabled:opacity-60';
export const primaryButton = `${button} bg-brand text-white hover:bg-brand-deep`;
export const quietButton = `${button} border-[1.5px] border-line bg-white text-ink hover:border-brand`;
export const dangerButton = `${button} bg-danger text-white hover:bg-booked`;
export const textLink = 'font-semibold text-brand underline underline-offset-4 hover:text-brand-deep';
export const input = 'block min-h-11 w-full min-w-0 rounded-lg border-2 border-field bg-white px-3 py-2 text-base text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:bg-cream disabled:text-ink-muted [&[type=date]]:px-2';
export const label = 'mb-1.5 block text-sm font-semibold text-ink';
export const panel = 'rounded-xl border border-line bg-white';
export const pageTitle = 'text-2xl font-extrabold text-balance';
export const sectionTitle = 'text-base font-extrabold';
