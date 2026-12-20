import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { findDocument } from '@/app/lib/documents';
import { loadBookingDocuments } from '@/app/lib/receipts';
import DocumentSheet from './DocumentSheet';
import PrintButton from './PrintButton';

// Always read fresh: an invoice shows the payments received so far.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
    title: 'Invoice & Receipt | Tuah Suci Homestay',
    robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// /booking/receipt?id=<booking id>&no=<INV-... or RCP-...>
// The unguessable booking id is the access token, as on the status page.
export default async function ReceiptPage({ searchParams }: { searchParams: SearchParams }) {
    const params = await searchParams;
    const id = typeof params.id === 'string' ? params.id : '';
    const number = typeof params.no === 'string' ? params.no : '';
    if (!id || !number) notFound();

    const loaded = await loadBookingDocuments(id);
    const doc = loaded ? findDocument(loaded.booking, loaded.receipts, number) : null;
    if (!doc) notFound();

    const pdfHref = `/api/receipt-pdf?id=${encodeURIComponent(id)}&no=${encodeURIComponent(doc.number)}`;
    return (
        <main lang="en" className="min-h-screen bg-cream py-6 px-3 sm:py-10 print:bg-white print:p-0">
            <nav className="max-w-[210mm] mx-auto mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden" aria-label="Document actions">
                <Link
                    href={`/booking/status?id=${encodeURIComponent(id)}`}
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
