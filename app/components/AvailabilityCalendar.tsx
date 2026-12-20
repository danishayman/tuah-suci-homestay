"use client";

import { useState, useEffect } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, isBefore, startOfDay } from 'date-fns';
import { ms } from 'date-fns/locale';
import Link from 'next/link';

type CalendarEvent = {
  start: Date;
  end: Date;
  summary: string;
};

interface GoogleCalendarEvent {
  summary: string;
  start: { dateTime?: string; date?: string; };
  end: { dateTime?: string; date?: string; };
}

export default function AvailabilityCalendar() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));
  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));

  useEffect(() => {
    // A slower response for a month the visitor already left must not overwrite the current one.
    let cancelled = false;
    async function fetchEvents() {
      try {
        setLoading(true);
        setError(false);
        const monthStart = startOfMonth(currentDate);
        const monthEnd = endOfMonth(currentDate);
        const timeMin = monthStart.toISOString();
        const timeMax = monthEnd.toISOString();

        const response = await fetch(`/api/calendar-events?timeMin=${timeMin}&timeMax=${timeMax}`, { cache: 'no-store' });
        if (!response.ok) throw new Error('Failed to fetch calendar events');

        const data = await response.json();
        if (cancelled) return;
        const processedEvents = (data.events ?? [])
          .filter((event: GoogleCalendarEvent) => event.summary)
          .map((event: GoogleCalendarEvent) => ({
            start: new Date(event.start.dateTime || event.start.date || ''),
            end: new Date(event.end.dateTime || event.end.date || ''),
            summary: event.summary
          }));

        setEvents(processedEvents);
      } catch (err) {
        if (cancelled) return;
        console.error('Error fetching calendar events:', err);
        setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchEvents();
    return () => { cancelled = true; };
  }, [currentDate, attempt]);

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStartDate = new Date(monthStart);
  calendarStartDate.setDate(monthStart.getDate() - monthStart.getDay());
  const calendarEndDate = new Date(monthEnd);
  calendarEndDate.setDate(monthEnd.getDate() + (6 - monthEnd.getDay()));
  const calendarDays = eachDayOfInterval({ start: calendarStartDate, end: calendarEndDate });

  const isDateBooked = (date: Date) => {
    return events.some(event => {
      if (!event.summary) return false;
      const isRelevantEvent = event.summary.toUpperCase().includes('BOOKED') || event.summary.toUpperCase().includes('TEMPAHAN');
      if (isRelevantEvent) {
        const checkDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        const eventStartDate = new Date(event.start.getFullYear(), event.start.getMonth(), event.start.getDate());
        const eventEndDate = new Date(event.end.getFullYear(), event.end.getMonth(), event.end.getDate());
        return checkDate >= eventStartDate && checkDate < eventEndDate;
      }
      return false;
    });
  };

  const weekDays = ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'];

  return (
    <section id="availability" className="py-16 px-4 sm:px-8 md:px-16 lg:px-24 bg-cream/90">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-4xl md:text-5xl font-playfair font-bold text-ink mb-4 animate-fadeIn">Kekosongan</h2>
          <p className="text-ink font-montserrat max-w-2xl mx-auto font-bold text-pretty">
            Semak tarikh kekosongan Tuah Suci Homestay untuk perancangan percutian anda.
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-lg overflow-hidden transform transition-all duration-300 hover:shadow-xl">
          <div className="bg-gradient-to-r from-ink to-brand text-white p-5 flex justify-between items-center">
            <button type="button" onClick={prevMonth} className="p-3 -m-1 rounded-full hover:bg-white/20 active:bg-white/30 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label="Bulan sebelumnya">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h3 className="font-montserrat font-semibold text-lg tracking-wide capitalize" aria-live="polite">{format(currentDate, 'MMMM yyyy', { locale: ms })}</h3>
            <button type="button" onClick={nextMonth} className="p-3 -m-1 rounded-full hover:bg-white/20 active:bg-white/30 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label="Bulan seterusnya">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          <div className="p-5">
            {loading ? (
              <div className="flex justify-center items-center py-24" role="status">
                <span className="sr-only">Memuatkan kalendar…</span>
                <div className="relative">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-t-2 border-brand"></div>
                  <div className="absolute top-0 left-0 right-0 bottom-0 flex items-center justify-center">
                    <div className="w-6 h-6 bg-white rounded-full"></div>
                  </div>
                </div>
              </div>
            ) : error ? (
              // Without the bookings every date would look free, so show no grid rather than a wrong one.
              <div role="alert" className="py-16 px-4 text-center font-montserrat">
                <p className="text-ink font-semibold">Kalendar kekosongan tidak dapat dimuatkan.</p>
                <p className="text-ink-muted text-sm mt-2">Semak sambungan internet anda, atau tanya kami terus di WhatsApp.</p>
                <button
                  type="button"
                  onClick={() => setAttempt(a => a + 1)}
                  className="mt-5 px-5 py-2.5 rounded-lg border-2 border-brand text-brand font-semibold text-sm hover:bg-brand hover:text-white transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  Cuba lagi
                </button>
              </div>
            ) : (
              <div className="animate-fadeIn">
                <div className="grid grid-cols-7 gap-2 mb-3" aria-hidden="true">
                  {weekDays.map(day => (
                    <div key={day} className="text-center font-montserrat font-semibold text-ink-muted py-2 text-sm">{day}</div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-2" role="list" aria-label={`Kekosongan ${format(currentDate, 'MMMM yyyy', { locale: ms })}`}>
                  {calendarDays.map(day => {
                    const booked = isDateBooked(day);
                    const isCurrentMonth = isSameMonth(day, currentDate);
                    const isToday = isSameDay(day, new Date());
                    const isPast = isBefore(startOfDay(day), startOfDay(new Date()));

                    const stateLabel = isPast ? 'telah berlalu' : booked ? 'telah ditempah' : 'tersedia';

                    if (!isCurrentMonth) {
                      return (
                        <div key={day.toString()} aria-hidden="true" />
                      );
                    }

                    return (
                      <div
                        key={day.toString()}
                        role="listitem"
                        aria-label={`${format(day, 'EEEE, d MMMM', { locale: ms })}, ${stateLabel}${isToday ? ', hari ini' : ''}`}
                        className={`
                          relative p-2 sm:p-3 text-center rounded-lg font-montserrat
                          transition-all duration-200 transform
                          ${isPast ? 'text-ink-faint' : ''}
                          ${booked && !isPast ? 'bg-booked-soft text-booked line-through decoration-booked/60' : ''}
                          ${!booked && !isPast ? 'bg-avail-soft text-avail' : ''}
                          ${isToday ? 'ring-2 ring-brand' : ''}
                        `}
                      >
                        <span className="inline-block w-full text-sm sm:text-base">{format(day, 'd')}</span>
                        {isToday && (
                          <span className="absolute -top-1 -right-1 flex h-3 w-3" aria-hidden="true">
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-brand"></span>
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-gray-200 p-4 bg-gray-50" aria-hidden="true">
            <div className="flex flex-wrap justify-center items-center gap-4 sm:gap-8">
              <div className="flex items-center">
                <div className="w-4 h-4 bg-avail-soft rounded-md border border-avail/50 mr-2"></div>
                <span className="text-sm text-ink font-montserrat">Tersedia</span>
              </div>
              <div className="flex items-center">
                <span className="mr-2 px-1 rounded bg-booked-soft text-booked text-sm line-through decoration-booked/60 leading-none">12</span>
                <span className="text-sm text-ink font-montserrat">Telah Ditempah</span>
              </div>
              <div className="flex items-center">
                <div className="w-4 h-4 border-2 border-brand rounded-md mr-2"></div>
                <span className="text-sm text-ink font-montserrat">Hari Ini</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 text-center">
          <Link
            href="/booking"
            className="inline-block font-montserrat px-8 py-4 text-base font-bold uppercase tracking-widest text-white bg-brand rounded-lg shadow-lg hover:bg-ink transition-all duration-200 motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0"
          >
            Tempah Sekarang
          </Link>
          <p className="text-ink-muted font-montserrat text-sm mt-4">
            Atau hubungi kami melalui{' '}
            <a
              href="https://wa.me/60175240056?text=Tuah%20Suci%20Homestay%20-%20Saya%20berminat%20untuk%20tempah%20homestay."
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand hover:text-ink font-medium hover:underline transition-colors duration-200"
            >
              WhatsApp +60 17-524 0056
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}