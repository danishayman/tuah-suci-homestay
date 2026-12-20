import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { findDocument } from '@/app/lib/documents';
import { loadBookingDocuments } from '@/app/lib/receipts';
import DocumentSheet from './DocumentSheet';
import PrintButton from './PrintButton';
import { authorizedBookingAccess } from '@/app/lib/booking-access';
import { bookingDocumentPath, bookingStatusPath, normalizeBookingId } from '@/app/lib/site';

// Always read fresh: an invoice shows the payments received so far.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
    title: 'Invoice & Receipt | Tuah Suci Homestay',
    robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ReceiptPage({ searchParams }: { searchParams: SearchParams }) {
    const params = await searchParams;
    const legacyId = typeof params.token === 'string' ? normalizeBookingId(params.token.split('.', 1)[0]) : null;
    const number = typeof params.no === 'string' ? params.no : '';
    if (legacyId) redirect(bookingDocumentPath(legacyId, number));
    const id = normalizeBookingId(params.id);
    if (!id || !number) notFound();
    const access = await authorizedBookingAccess(id);
    if (!access) redirect(bookingStatusPath(id, number));

    const loaded = await loadBookingDocuments(id, access.access_version);
    const doc = loaded ? findDocument(loaded.booking, loaded.receipts, number) : null;
    if (!doc) notFound();

    const pdfHref = bookingDocumentPath(id, doc.number, true);
    return (
        <main lang="en" className="min-h-screen bg-cream py-6 px-3 sm:py-10 print:bg-white print:p-0">
            <nav className="max-w-[210mm] mx-auto mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden" aria-label="Document actions">
                <Link
                    href={bookingStatusPath(id)}
                    className="text-sm font-montserrat font-semibold text-brand hover:underline"
                >
                    ← Back to booking
                </Link>
                <div className="flex gap-2">
                    <PrintButton />
                    <a
                        href={pdfHref}
                        download={doc.filename}
                        className="px-4 py-2.5 rounded-lg bg-ink hover:bg-brand text-white font-montserrat font-bold text-sm transition-colors duration-200"
                    >
                        Download PDF
                    </a>
                </div>
            </nav>
            <DocumentSheet doc={doc} />
        </main>
    );
}
