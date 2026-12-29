"use client";

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import HoldNotice, { type ActiveHold } from '@/app/components/HoldNotice';
import Link from 'next/link';
import type { PublicBooking } from '@/app/lib/supabase';
import { balanceDue, formatRM, todayInMalaysia } from '@/app/lib/pricing';
import { formatDate } from '@/app/lib/dateFormat';
import { bookingDocumentPath, bookingStatusPath, normalizeBookingId } from '@/app/lib/site';
import { useOnlineBooking } from '@/app/components/OnlineBookingProvider';

const POLL_INTERVAL_MS = 3000;
const MAX_POLLS = 20; // about one minute
const PAYMENT_CHECK_NOTICE = 'Sila tunggu sehingga semakan selesai. Jangan muat semula halaman ini atau tutup pelayar.';

type BookingDocument = { type: 'invoice' | 'receipt'; number: string; kind?: 'deposit' | 'balance' };

const documentName = (doc: BookingDocument) =>
    doc.type === 'invoice' ? 'Invois' : doc.kind === 'balance' ? 'Resit baki' : 'Resit deposit';

type View =
    | 'loading'
    | 'confirmed'
    | 'balanceDue'
    | 'balanceProcessing'
    | 'balanceLate'
    | 'fullyPaid'
    | 'processing'
    | 'unpaid'
    | 'expired'
    | 'cancelled'
    | 'refund'
    | 'access'
    | 'notfound'
    | 'error';

const VIEW_TEXT: Record<Exclude<View, 'loading'>, { title: string; message: string; tone: string }> = {
    confirmed: {
        title: 'Tempahan Disahkan',
        message: 'Terima kasih. Bayaran deposit anda telah diterima.',
        tone: 'bg-success',
    },
    balanceDue: {
        title: 'Bayaran baki',
        message: 'Bayar baki dulu sebelum ambil kunci ya.',
        tone: 'bg-warning',
    },
    balanceProcessing: {
        title: 'Semakan bayaran baki',
        message: PAYMENT_CHECK_NOTICE,
        tone: 'bg-warning',
    },
    balanceLate: {
        title: 'Baki belum dibayar',
        message: 'Dah tak boleh bayar baki online. WhatsApp kami untuk bantuan.',
        tone: 'bg-danger',
    },
    fullyPaid: {
        title: 'Bayaran Penuh Diterima',
        message: 'Terima kasih. Sila tunjukkan halaman ini semasa mengambil kunci.',
        tone: 'bg-success',
    },
    processing: {
        title: 'Semakan bayaran',
        message: PAYMENT_CHECK_NOTICE,
        tone: 'bg-warning',
    },
    unpaid: {
        title: 'Menunggu bayaran',
        message: 'Kami belum terima bayaran. Semak status dulu sebelum cuba lagi.',
        tone: 'bg-warning',
    },
    expired: {
        title: 'Tempahan sementara dah tamat',
        message: 'Kami tak terima bayaran sebelum masa tamat. Buat tempahan baru untuk pilih tarikh semula.',
        tone: 'bg-danger',
    },
    cancelled: {
        title: 'Tempahan dah dibatalkan',
        message: 'Kalau ada soalan tentang tempahan ni, WhatsApp kami ya.',
        tone: 'bg-danger',
    },
    refund: {
        title: 'WhatsApp kami',
        message: 'Kami dah terima bayaran, tapi tetamu lain dah tempah tarikh tu. Kami akan pulangkan bayaran tu.',
        tone: 'bg-danger',
    },
    access: {
        title: 'Akses tempahan',
        message: 'Buka pautan ini dalam pelayar yang digunakan semasa tempahan. Jika perlu, WhatsApp kami untuk semak bayaran atau dapatkan resit.',
        tone: 'bg-brand',
    },
    notfound: {
        title: 'Tempahan tak dijumpai',
        message: 'Semak semula link tempahan atau WhatsApp kami.',
        tone: 'bg-danger',
    },
    error: {
        title: 'Tak dapat semak status',
        message: 'Semak sambungan internet dan cuba lagi. Kalau dah bayar, jangan bayar sekali lagi.',
        tone: 'bg-warning',
    },
};

function Spinner() {
    return (
        <div className="min-h-screen bg-cream flex flex-col items-center justify-center gap-4 p-4 text-center" role="status">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-t-2 border-brand" aria-hidden="true"></div>
            <p className="max-w-xs text-sm font-montserrat text-ink-muted">{PAYMENT_CHECK_NOTICE}</p>
        </div>
    );
}

function BookingStatusRoute() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const id = normalizeBookingId(searchParams.get('id'));
    const legacyId = normalizeBookingId(searchParams.get('token')?.split('.', 1)[0]);
    const document = searchParams.get('document');
    const returningFromBalance = searchParams.get('baki') === '1';

    useEffect(() => {
        if (legacyId) router.replace(bookingStatusPath(id ?? legacyId, document ?? undefined));
    }, [document, id, legacyId, router]);

    if (legacyId) return <Spinner />;
    return <BookingStatusContent key={id} id={id} document={document} returningFromBalance={returningFromBalance} />;
}

function BookingStatusContent({ id, document, returningFromBalance }: {
    id: string | null;
    document: string | null;
    returningFromBalance: boolean;
}) {
    const onlineBooking = useOnlineBooking();
    const [sessionUnavailable, setSessionUnavailable] = useState(false);
    const [booking, setBooking] = useState<PublicBooking | null>(null);
    const [hold, setHold] = useState<ActiveHold | null>(null);
    const [documents, setDocuments] = useState<BookingDocument[]>([]);
    const [balanceOpen, setBalanceOpen] = useState(false);
    const [startingBalance, setStartingBalance] = useState(false);
    const [balanceError, setBalanceError] = useState<string | null>(null);
    const [loaded, setLoaded] = useState(false);
    const [notFound, setNotFound] = useState(false);
    const [pollsLeft, setPollsLeft] = useState(MAX_POLLS);
    const [attempt, setAttempt] = useState(0);

    // The payment state always comes from the server, never from the URL.
    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        let timer: ReturnType<typeof setTimeout>;
        let remaining = MAX_POLLS;

        async function load() {
            let status: string | null = null;
            try {
                const response = await fetch(`/api/booking-status?id=${encodeURIComponent(id!)}`, { cache: 'no-store' });
                if (cancelled) return;
                if (response.ok) {
                    if (document) {
                        window.location.replace(bookingDocumentPath(id!, document));
                        return;
                    }
                    const data = await response.json();
                    if (cancelled) return;
                    setBooking(data.booking);
                    setHold(data.hold);
                    setDocuments(Array.isArray(data.documents) ? data.documents : []);
                    setBalanceOpen(Boolean(data.balanceOpen));
                    status = data.booking.payment_status;
                    if (returningFromBalance && status === 'paid' && data.booking.balance_status === 'unpaid') {
                        status = 'balance_pending';
                    }
                } else if (response.status === 401) {
                    status = 'access';
                    setBooking(null);
                    setSessionUnavailable(true);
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
            if ((status === 'pending' || status === 'balance_pending' || status === null) && remaining > 0) {
                timer = setTimeout(load, POLL_INTERVAL_MS);
            }
        }

        load();
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [id, document, attempt, returningFromBalance]);

    let view: View;
    if (!id) view = 'notfound';
    else if (sessionUnavailable) view = 'access';
    else if (notFound) view = 'notfound';
    else if (!loaded) view = 'loading';
    // No answer yet: keep showing progress while retries remain, then admit the check failed.
    else if (!booking) view = pollsLeft > 0 ? 'processing' : 'error';
    else if (booking.payment_status === 'paid') {
        if (booking.balance_status === 'paid') view = 'fullyPaid';
        else if (returningFromBalance && pollsLeft > 0) view = 'balanceProcessing';
        else if (balanceOpen && todayInMalaysia() >= booking.check_in) view = 'balanceDue';
        else if (todayInMalaysia() > booking.check_out) view = 'balanceLate';
        else view = 'confirmed';
    }
    else if (booking.payment_status === 'pending') view = pollsLeft > 0 ? 'processing' : 'unpaid';
    else if (booking.payment_status === 'refund_needed') view = 'refund';
    else if (booking.payment_status === 'cancelled') view = 'cancelled';
    else view = 'expired';

    if (view === 'loading') return <Spinner />;

    const retry = () => {
        setLoaded(false);
        setPollsLeft(MAX_POLLS);
        setAttempt(a => a + 1);
    };

    const payBalance = async () => {
        setStartingBalance(true);
        setBalanceError(null);
        try {
            const response = await fetch('/api/pay-balance', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id }),
            });
            const data = await response.json().catch(() => ({}));
            if (response.ok && data.paymentUrl) {
                window.location.href = data.paymentUrl;
                return;
            }
            if (response.status === 401) {
                setBooking(null);
                setSessionUnavailable(true);
            } else {
                setBalanceError(data.error || 'Tak dapat mulakan bayaran. Cuba lagi ya.');
            }
        } catch {
            setBalanceError('Semak sambungan internet dan cuba lagi.');
        }
        setStartingBalance(false);
    };

    const text = view === 'expired' && !onlineBooking
        ? { ...VIEW_TEXT.expired, message: 'Kami tak terima bayaran sebelum masa tamat. WhatsApp kami untuk tempahan baru.' }
        : VIEW_TEXT[view];
    const isConfirmed = view === 'confirmed' || view === 'balanceDue' || view === 'balanceProcessing' || view === 'balanceLate' || view === 'fullyPaid';
    const balance = booking ? balanceDue(booking) : 0;
    const whatsappText = booking
        ? `Hi Tuah Suci Homestay, ini maklumat tempahan saya.\n\nNama: ${booking.guest_name}\nCheck-in: ${formatDate(booking.check_in)}\nCheck-out: ${formatDate(booking.check_out)}\nID tempahan: ${booking.id}`
        : id ? `Hi Tuah Suci Homestay, saya perlukan bantuan dengan tempahan saya.\nID tempahan: ${id}`
            : 'Hi Tuah Suci Homestay, saya perlukan bantuan dengan tempahan saya.';

    return (
        <div className="min-h-screen bg-cream flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-line shadow-[0_18px_50px_-30px_rgba(34,41,46,0.55)] w-full max-w-md overflow-hidden">
                {/* Status Header */}
                <div className={`p-8 text-center ${text.tone}`} role="status" aria-live="polite">
                    <div className="mb-4">
                        {view === 'processing' || view === 'balanceProcessing' ? (
                            <div className="animate-spin rounded-full h-14 w-14 mx-auto border-b-2 border-t-2 border-white" aria-hidden="true"></div>
                        ) : (
                            <svg className="w-16 h-16 mx-auto text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                {view === 'confirmed' || view === 'fullyPaid' ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                ) : view === 'unpaid' || view === 'error' || view === 'balanceDue' || view === 'balanceLate' ? (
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
                <div className="porch-tiles" aria-hidden="true" />

                {/* Booking Details */}
                {booking && (
                    <dl className="p-6 space-y-3">
                        {[
                            ['Nama', booking.guest_name],
                            ['Daftar masuk', formatDate(booking.check_in)],
                            ['Daftar keluar', formatDate(booking.check_out)],
                            ['Malam', `${booking.total_nights} malam`],
                            ['Tetamu', `${booking.guest_count} orang`],
                        ].map(([label, value]) => (
                            <div key={label} className="flex justify-between items-center gap-4 py-2 border-b border-line">
                                <dt className="text-sm text-ink-muted font-montserrat shrink-0">{label}</dt>
                                <dd className="text-sm font-semibold text-ink font-montserrat text-right min-w-0 break-words">{value}</dd>
                            </div>
                        ))}
                        {[
                            ['Jumlah', formatRM(booking.total_amount)],
                            ['Deposit', `${formatRM(booking.deposit_amount)}${isConfirmed ? ' (paid)' : ''}`],
                        ].map(([label, value]) => (
                            <div key={label} className="flex justify-between items-center gap-4 py-2 border-b border-line">
                                <dt className="text-sm text-ink-muted font-montserrat shrink-0">{label}</dt>
                                <dd className="text-sm font-semibold text-ink font-montserrat text-right">{value}</dd>
                            </div>
                        ))}
                        {balance > 0 && (
                            <div className="flex justify-between items-center gap-4 py-2">
                                <dt className="text-sm text-ink-muted font-montserrat">
                                    Baki
                                    {booking.balance_status !== 'paid' && (
                                        <span className="block text-xs">{onlineBooking
                                            ? `Baki boleh dijelaskan secara dalam talian selewat-lewatnya pada hari daftar masuk (${formatDate(booking.check_in)}).`
                                            : 'Bayaran online ditutup sementara. WhatsApp kami untuk uruskan bayaran baki.'}</span>
                                    )}
                                </dt>
                                <dd className="text-lg font-bold text-ink font-playfair text-right">
                                    {formatRM(balance)}
                                    {booking.balance_status === 'paid' && (
                                        <span className="block text-xs font-montserrat font-semibold text-success">Dibayar sepenuhnya</span>
                                    )}
                                </dd>
                            </div>
                        )}
                    </dl>
                )}

                {/* Invoice and receipts */}
                {isConfirmed && id && documents.length > 0 && (
                    <section className="px-6 pb-6" aria-labelledby="documents-heading">
                        <h2 id="documents-heading" className="text-sm font-bold text-ink font-montserrat mb-2">
                            Invois dan Resit
                        </h2>
                        <ul className="divide-y divide-line border border-line rounded-lg">
                            {documents.map((doc) => {
                                return (
                                    <li key={doc.number} className="flex items-center justify-between gap-3 px-3 py-2.5">
                                        <span className="text-sm font-montserrat min-w-0">
                                            <span className="block text-ink-muted text-xs">{documentName(doc)}</span>
                                            <span className="font-semibold text-ink">{doc.number}</span>
                                        </span>
                                        <span className="flex gap-3 shrink-0 text-sm font-montserrat font-semibold">
                                            <Link href={bookingDocumentPath(id, doc.number)} className="text-brand hover:underline">
                                                Lihat
                                            </Link>
                                            <a href={bookingDocumentPath(id, doc.number, true)} download className="text-brand hover:underline">
                                                PDF
                                            </a>
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                )}

                {/* Actions */}
                <div className={`p-6 space-y-3 ${booking ? 'pt-0' : ''}`}>
                    {view === 'unpaid' && hold && <HoldNotice initial={hold} />}
                    {view === 'unpaid' && !hold && (
                        <button className="w-full underline" onClick={retry}>Semak status bayaran</button>
                    )}

                    {(view === 'balanceDue' || (view === 'confirmed' && balanceOpen && balance > 0)) && (
                        <>
                            {view === 'confirmed' && (
                                <p className="text-sm text-ink-muted font-montserrat bg-cream rounded-lg px-4 py-3">
                                    Baki bayaran boleh dijelaskan mulai sekarang hingga hari daftar masuk (<strong>{booking && formatDate(booking.check_in)}</strong>), sebelum pengambilan kunci. {booking?.guest_email && 'Pautan pembayaran akan dihantar melalui e-mel pada pagi hari daftar masuk.'}
                                </p>
                            )}
                            {balanceError && (
                                <div role="alert" className="bg-booked-soft border border-danger/30 text-danger px-4 py-3 rounded-lg text-sm font-montserrat">{balanceError}</div>
                            )}
                            <button
                                type="button"
                                onClick={payBalance}
                                disabled={startingBalance}
                                aria-busy={startingBalance}
                                className="block w-full py-3 rounded-lg bg-gold hover:bg-gold-hover text-ink font-montserrat font-bold text-center transition-all duration-200 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {startingBalance ? 'Memproses…' : `Bayar Baki — ${formatRM(balance)}`}
                            </button>
                            {startingBalance && (
                                <p role="status" className="text-sm font-montserrat text-ink-muted">
                                    Sila tunggu sehingga halaman pembayaran dibuka. Jangan muat semula halaman ini atau tutup pelayar.
                                </p>
                            )}
                        </>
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

                    {view === 'expired' && onlineBooking && (
                        <Link
                            href="/booking"
                            className="block w-full py-3 rounded-lg bg-gold hover:bg-gold-hover text-ink font-montserrat font-bold text-center transition-all duration-200"
                        >
                            Buat Tempahan Baru
                        </Link>
                    )}

                    {(isConfirmed || view === 'refund' || view === 'unpaid' || view === 'cancelled' || view === 'access' || view === 'notfound' || view === 'error' || (!onlineBooking && view === 'expired')) && (
                        <a
                            href={`https://wa.me/60175240056?text=${encodeURIComponent(whatsappText)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block w-full py-3 rounded-lg bg-brand hover:bg-brand-deep text-white font-montserrat font-bold text-center transition-all duration-200"
                        >
                            WhatsApp Kami
                        </a>
                    )}

                    <Link
                        href="/"
                        className="block w-full py-3 rounded-lg border-[1.5px] border-brand bg-white text-brand hover:bg-brand hover:text-white font-bold text-center transition-colors duration-200"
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
            <BookingStatusRoute />
        </Suspense>
    );
}
