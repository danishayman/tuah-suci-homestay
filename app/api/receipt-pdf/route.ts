import { NextResponse } from 'next/server';
import { findDocument } from '@/app/lib/documents';
import { loadBookingDocuments } from '@/app/lib/receipts';
import { renderDocumentPdf } from '@/app/lib/receipt-pdf';

export const runtime = 'nodejs';

// GET /api/receipt-pdf?id=<booking id>&no=<INV-... or RCP-...>
// Downloads one invoice or receipt as a PDF. The unguessable booking id is the access token.
export async function GET(request: Request) {
    try {
        const params = new URL(request.url).searchParams;
        const id = params.get('id') ?? '';
        const number = params.get('no') ?? '';
        const loaded = id && number ? await loadBookingDocuments(id) : null;
        const doc = loaded ? findDocument(loaded.booking, loaded.receipts, number) : null;
        if (!doc) {
            return NextResponse.json({ error: 'Dokumen tak jumpa.' }, { status: 404 });
        }

        const pdf = await renderDocumentPdf(doc);
        return new NextResponse(new Uint8Array(pdf), {
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': `attachment; filename="${doc.filename}"`,
                'Cache-Control': 'private, no-store',
                'X-Robots-Tag': 'noindex',
            },
        });
    } catch (error) {
        console.error('Error making document PDF:', error);
        return NextResponse.json({ error: 'PDF tak dapat dibuat. Cuba lagi ya.' }, { status: 500 });
    }
}
