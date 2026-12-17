"use client";

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import type { PublicBooking } from '@/app/lib/supabase';

const POLL_INTERVAL_MS = 3000;
const MAX_POLLS = 20; // about one minute

type View = 'loading' | 'paid' | 'processing' | 'unpaid' | 'expired' | 'refund' | 'notfound' | 'error';

const VIEW_TEXT: Record<Exclude<View, 'loading'>, { title: string; message: string; tone: string }> = {
    paid: {
        title: 'Pembayaran Berjaya!',
        message: 'Terima kasih! Tempahan anda telah disahkan.',
        tone: 'bg-success',
    },
    processing: {
        title: 'Pembayaran Dalam Proses',
        message: 'Kami sedang mengesahkan pembayaran anda. Sila tunggu sebentar.',
        tone: 'bg-warning',
    },
    unpaid: {
        title: 'Pembayaran Belum Selesai',
        message: 'Kami belum menerima pembayaran anda. Tarikh anda masih disimpan buat sementara.',
        tone: 'bg-warning',
    },
    expired: {
        title: 'Tempahan Tamat Tempoh',
        message: 'Pembayaran tidak diterima dalam masa yang ditetapkan. Sila buat tempahan baharu.',
        tone: 'bg-danger',
    },
    refund: {
        title: 'Sila Hubungi Kami',
        message: 'Pembayaran anda diterima selepas tempoh tempahan tamat dan tarikh tersebut telah diambil. Kami akan memulangkan bayaran anda.',
        tone: 'bg-danger',
    },
    notfound: {
        title: 'Tempahan Tidak Dijumpai',
        message: 'Kami tidak dapat mencari tempahan ini. Semak pautan anda, atau hubungi kami di WhatsApp.',
        tone: 'bg-danger',
    },
    error: {
        title: 'Status Tidak Dapat Disemak',
        message: 'Kami tidak dapat menghubungi pelayan sekarang. Ini tidak menjejaskan pembayaran anda. Semak sambungan internet anda dan cuba lagi.',
        tone: 'bg-warning',
    },
};

function Spinner() {
    return (
        <div className="min-h-screen bg-cream flex items-center justify-center" role="status">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-t-2 border-brand" aria-hidden="true"></div>
            <span className="sr-only">Menyemak status tempahan…</span>
        </div>
    );
}

function BookingStatusContent() {
    const bookingId = useSearchParams().get('id');

    const [booking, setBooking] = useState<PublicBooking | null>(null);
    const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
    const [loaded, setLoaded] = useState(false);
    const [notFound, setNotFound] = useState(false);
    const [pollsLeft, setPollsLeft] = useState(MAX_POLLS);
    const [attempt, setAttempt] = useState(0);

    // The payment state always comes from the server, never from the URL.
    useEffect(() => {
        if (!bookingId) return;
        let cancelled = false;
        let timer: ReturnType<typeof setTimeout>;
        let remaining = MAX_POLLS;

        async function load() {
            let status: string | null = null;
            try {
                const response = await fetch(`/api/booking-status?id=${encodeURIComponent(bookingId!)}`, { cache: 'no-store' });
                if (cancelled) return;
                if (response.ok) {
                    const data = await response.json();
                    setBooking(data.booking);
                    setCheckoutUrl(data.checkoutUrl);
                    status = data.booking.payment_status;
                } else if (response.status === 404 || response.status === 400) {
                    status = 'notfound';
                    setNotFound(true);
                }
            } catch (err) {
                console.error('Error fetching booking status:', err);
            }
            if (cancelled) return;
            setLoaded(true);
            remaining -= 1;
            setPollsLeft(remaining);
            // Keep checking while the payment may still be confirmed.
            if ((status === 'pending' || status === null) && remaining > 0) {
                timer = setTimeout(load, POLL_INTERVAL_MS);
            }
        }

        load();
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [bookingId, attempt]);

    let view: View;
    if (!bookingId) view = 'notfound';
    else if (notFound) view = 'notfound';
    else if (!loaded) view = 'loading';
    // No answer yet: keep showing progress while retries remain, then admit the check failed.
    else if (!booking) view = pollsLeft > 0 ? 'processing' : 'error';
    else if (booking.payment_status === 'paid') view = 'paid';
    else if (booking.payment_status === 'pending') view = pollsLeft > 0 ? 'processing' : 'unpaid';
    else if (booking.payment_status === 'refund_needed') view = 'refund';
    else view = 'expired';

    if (view === 'loading') return <Spinner />;

    const retry = () => {
        setLoaded(false);
        setPollsLeft(MAX_POLLS);
        setAttempt(a => a + 1);
    };

    const text = VIEW_TEXT[view];
    const whatsappText = booking
        ? `Tuah Suci Homestay - Tempahan saya.\n\nNama: ${booking.guest_name}\nDaftar Masuk: ${booking.check_in}\nDaftar Keluar: ${booking.check_out}\nID Tempahan: ${booking.id}`
        : 'Tuah Suci Homestay - Saya perlukan bantuan dengan tempahan saya.';

    return (
        <div className="min-h-screen bg-cream flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
                {/* Status Header */}
                <div className={`p-8 text-center ${text.tone}`} role="status" aria-live="polite">
                    <div className="mb-4">
                        {view === 'processing' ? (
                            <div className="animate-spin rounded-full h-14 w-14 mx-auto border-b-2 border-t-2 border-white" aria-hidden="true"></div>
                        ) : (
                            <svg className="w-16 h-16 mx-auto text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                {view === 'paid' ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                ) : view === 'unpaid' || view === 'error' ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                ) : (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                )}
                            </svg>
                        )}
                    </div>
                    <h1 className="text-2xl font-playfair font-bold text-white">{text.title}</h1>
                    <p className="text-white/90 font-montserrat text-sm mt-2">{text.message}</p>
                </div>

                {/* Booking Details */}
                {booking && (
                    <dl className="p-6 space-y-3">
                        {[
                            ['Nama', booking.guest_name],
                            ['Daftar Masuk', booking.check_in],
                            ['Daftar Keluar', booking.check_out],
                            ['Bilangan Malam', `${booking.total_nights} malam`],
                            ['Bilangan Tetamu', `${booking.guest_count} orang`],
                        ].map(([label, value]) => (
                            <div key={label} className="flex justify-between items-center gap-4 py-2 border-b border-gray-100">
                                <dt className="text-sm text-ink-muted font-montserrat shrink-0">{label}</dt>
                                <dd className="text-sm font-semibold text-ink font-montserrat text-right min-w-0 break-words">{value}</dd>
                            </div>
                        ))}
                        <div className="flex justify-between items-center gap-4 py-2">
                            <dt className="text-sm text-ink-muted font-montserrat">Jumlah</dt>
                            <dd className="text-lg font-bold text-ink font-playfair">
                                RM{(booking.total_amount / 100).toLocaleString('ms-MY', { minimumFractionDigits: 2 })}
                            </dd>
                        </div>
                    </dl>
                )}

                {/* Actions */}
                <div className={`p-6 space-y-3 ${booking ? 'pt-0' : ''}`}>
                    {view === 'unpaid' && checkoutUrl && (
                        <a
                            href={checkoutUrl}
                            className="block w-full py-3 rounded-lg bg-gold hover:bg-gold-hover text-ink font-montserrat font-bold text-center transition-all duration-200"
                        >
                            Teruskan Pembayaran
                        </a>
                    )}

                    {view === 'error' && (
                        <button
                            type="button"
                            onClick={retry}
                            className="block w-full py-3 rounded-lg bg-gold hover:bg-gold-hover text-ink font-montserrat font-bold text-center transition-all duration-200 cursor-pointer"
                        >
                            Cuba Lagi
                        </button>
                    )}

                    {view === 'expired' && (
                        <Link
                            href="/booking"
                            className="block w-full py-3 rounded-lg bg-gold hover:bg-gold-hover text-ink font-montserrat font-bold text-center transition-all duration-200"
                        >
                            Buat Tempahan Baharu
                        </Link>
                    )}

                    {(view === 'paid' || view === 'refund' || view === 'unpaid' || view === 'notfound' || view === 'error') && (
                        <a
                            href={`https://wa.me/60175240056?text=${encodeURIComponent(whatsappText)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block w-full py-3 rounded-lg bg-whatsapp hover:bg-success text-white font-montserrat font-bold text-center transition-all duration-200"
                        >
                            Hubungi Kami di WhatsApp
                        </a>
                    )}

                    <Link
                        href="/"
                        className="block w-full py-3 rounded-lg bg-gradient-to-r from-ink to-brand hover:from-brand hover:to-ink text-white font-montserrat font-bold text-center transition-all duration-200"
                    >
                        Kembali ke Laman Utama
                    </Link>
                </div>
            </div>
        </div>
    );
}

export default function BookingStatusPage() {
    return (
        <Suspense fallback={<Spinner />}>
            <BookingStatusContent />
        </Suspense>
    );
}
