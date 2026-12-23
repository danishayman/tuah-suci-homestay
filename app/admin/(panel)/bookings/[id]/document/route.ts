import { currentAdmin } from '@/app/lib/admin/auth';
import { findDocument } from '@/app/lib/documents';
import { getReceipts } from '@/app/lib/receipts';
import { renderDocumentPdf } from '@/app/lib/receipt-pdf';
import { normalizeBookingId } from '@/app/lib/site';
import { getSupabase, type Booking } from '@/app/lib/supabase';

// Downloads an invoice or receipt for the admin, to forward on WhatsApp.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        if (!(await currentAdmin())) return new Response('Log in first', { status: 401 });
        const id = normalizeBookingId((await params).id);
        const number = new URL(request.url).searchParams.get('no') ?? '';
        if (!id || !number) return new Response('Not found', { status: 404 });
        const { data, error } = await getSupabase().from('bookings').select('*').eq('id', id).maybeSingle();
        if (error) throw error;
        const doc = data ? findDocument(data as Booking, await getReceipts(id), number) : null;
        if (!doc) return new Response('Not found', { status: 404 });
        return new Response(new Uint8Array(await renderDocumentPdf(doc)), {
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': `attachment; filename="${doc.filename}"`,
                'Cache-Control': 'private, no-store',
            },
        });
    } catch (error) {
        console.error('Admin document failed:', error);
        return new Response('The PDF could not be made. Try again.', { status: 500 });
    }
}
