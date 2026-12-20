// Date helpers for the homepage booking box. Dates are plain yyyy-MM-dd strings in Malaysia time.
import { addDays, format, parseISO } from 'date-fns';
import { ms } from 'date-fns/locale';

export const addDaysIso = (iso: string, days: number) => format(addDays(parseISO(iso), days), 'yyyy-MM-dd');

export const SHORT_DAYS = ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'];

export const dayShort = (iso: string) => SHORT_DAYS[parseISO(iso).getDay()];
export const dayNumber = (iso: string) => String(parseISO(iso).getDate());
/** "25 Dis" */
export const shortDate = (iso: string) => format(parseISO(iso), 'd MMM', { locale: ms });
/** "Jumaat, 25 Disember" */
export const longDate = (iso: string) => format(parseISO(iso), 'EEEE, d MMMM', { locale: ms });

export type Selection = { checkIn: string; checkOut: string };

export const nightsOf = (s: Selection) =>
    Math.round((parseISO(s.checkOut).getTime() - parseISO(s.checkIn).getTime()) / 86_400_000);

/** The /booking link for a stay, or the plain booking page when no dates are chosen. */
export const bookingHref = (s: Selection | null) =>
    s ? `/booking?checkIn=${s.checkIn}&checkOut=${s.checkOut}` : '/booking';

/** Sent by the booking box whenever the chosen nights change, so the phone booking bar can follow. */
export const SELECTION_EVENT = 'tuahsuci:selection';
