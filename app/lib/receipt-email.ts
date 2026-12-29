// Guest emails that carry invoices and receipts: shown in the email, attached as PDFs,
// and linked to the printable page. SERVER ONLY.
import type { Booking } from './supabase';
import { BUSINESS } from './business';
import { invoiceView, receiptView, formatMoney, formatDay, type DocumentView, type Field, type Label } from './documents';
import { getReceipts, markReceiptEmailed, type Receipt } from './receipts';
import { renderDocumentPdf } from './receipt-pdf';
import { buttonHtml, CONTACT_HTML, escapeHtml, sendEmail } from './email';
import { balanceDue } from './pricing';
import { bookingDocumentUrl, bookingStatusUrl } from './site';
import { isOnlineBookingOn } from './site-settings';

const INK = '#183B4E';
const MUTED = '#4D6270';
const FAINT = '#7F909B';
const LINE = '#E3DCCB';
const CREAM = '#F8F4EA';

const e = escapeHtml;

const fieldRows = (fields: Field[]) =>
    fields
        .map(
            (field) =>
                `<tr><td style="padding:4px 12px 4px 0;color:${MUTED};font-size:12px;vertical-align:top">${e(field.label)}</td>` +
                `<td style="padding:4px 0;text-align:right;font-size:13px;vertical-align:top;word-break:break-all;${field.strong ? 'font-weight:bold' : ''}">${e(field.value)}</td></tr>`
        )
        .join('');

const sectionLabel = (label: Label) =>
    `<div style="font-size:11px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:${MUTED};margin:0 0 6px">${e(label)}</div>`;

/** An invoice or receipt as email HTML: tables and inline styles only, readable in any mail app. */
export function documentHtml(doc: DocumentView): string {
    const tone = doc.status.paid ? '#2D6A4F' : '#8C5A0F';
    const items = doc.items
        .map(
            (item) =>
                `<tr><td style="padding:8px 8px 8px 0;border-bottom:1px solid ${LINE};font-size:13px"><strong>${e(item.description)}</strong><br><span style="color:${MUTED};font-size:12px">${e(item.detail)}</span></td>` +
                `<td style="padding:8px 0;border-bottom:1px solid ${LINE};font-size:13px;text-align:right;white-space:nowrap">${e(item.quantity)}</td>` +
                `<td style="padding:8px 0 8px 12px;border-bottom:1px solid ${LINE};font-size:13px;text-align:right;white-space:nowrap">${e(item.amount)}</td></tr>`
        )
        .join('');
    const totals = doc.totals
        .map(
            (field) =>
                `<tr><td colspan="2" style="padding:8px 0;text-align:right;color:${MUTED};font-size:12px">${e(field.label)}</td>` +
                `<td style="padding:8px 0 8px 12px;text-align:right;font-size:16px;font-weight:bold;white-space:nowrap">${e(field.value)}</td></tr>`
        )
        .join('');
    const payments = doc.payments
        .map(
            (payment) =>
                `<tr><td style="padding:4px 8px 4px 0;font-size:12px;border-bottom:1px solid ${LINE}">${e(payment.receiptNo)}</td>` +
                `<td style="padding:4px 8px 4px 0;font-size:12px;color:${MUTED};border-bottom:1px solid ${LINE}">${e(payment.date)} - ${e(payment.description)}</td>` +
                `<td style="padding:4px 0;font-size:12px;text-align:right;border-bottom:1px solid ${LINE};white-space:nowrap">${e(payment.amount)}</td></tr>`
        )
        .join('');
    const stay = doc.stay
        .map(
            (field) =>
                `<td style="padding:10px 12px;vertical-align:top"><span style="color:${FAINT};font-size:11px">${e(field.label)}</span><br><strong style="font-size:14px">${e(field.value)}</strong></td>`
        )
        .join('');

    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;border:1px solid ${LINE};border-radius:8px;border-collapse:separate;color:${INK};font-family:Arial,Helvetica,sans-serif">
<tr><td style="padding:20px 20px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td style="vertical-align:top;font-size:12px;color:${MUTED};line-height:1.5">
      <div style="font-size:18px;font-weight:bold;color:${INK}">${e(BUSINESS.tradingName)}</div>
      <strong style="color:${INK}">${e(BUSINESS.legalName)}</strong><br>
      SSM Reg. No.: ${e(BUSINESS.registrationNo)}<br>
      ${BUSINESS.addressLines.map(e).join('<br>')}<br>
      Tel/WhatsApp: ${e(BUSINESS.phone)}
    </td>
    <td style="vertical-align:top;text-align:right">
      <div style="font-size:24px;font-weight:bold;letter-spacing:2px">${e(doc.title)}</div>
      <div style="font-size:11px;color:${FAINT};letter-spacing:1px">${e(doc.number)}</div>
      <div style="display:inline-block;margin-top:8px;padding:4px 8px;border:1px solid ${tone};border-radius:4px;color:${tone};font-size:11px;font-weight:bold">${e(doc.status.label)}</div>
    </td>
  </tr></table>
  <div style="height:2px;background:#DDA853;margin:16px 0"></div>
</td></tr>
<tr><td style="padding:0 20px">
  ${sectionLabel(doc.partyLabel)}
  <div style="font-size:15px;font-weight:bold">${e(doc.party.name)}</div>
  <div style="font-size:12px;color:${MUTED}">${e(doc.party.email)}<br>${e(doc.party.phone)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">${fieldRows(doc.meta)}</table>
</td></tr>
<tr><td style="padding:16px 20px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};border-radius:6px"><tr>${stay}</tr></table>
</td></tr>
<tr><td style="padding:16px 20px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr><th style="text-align:left;font-size:11px;color:${MUTED};border-bottom:1px solid ${INK};padding:0 0 6px">Description</th>
        <th style="text-align:right;font-size:11px;color:${MUTED};border-bottom:1px solid ${INK};padding:0 0 6px">Qty</th>
        <th style="text-align:right;font-size:11px;color:${MUTED};border-bottom:1px solid ${INK};padding:0 0 6px 12px">Amount</th></tr>
    ${items}
    ${totals}
  </table>
</td></tr>
<tr><td style="padding:16px 20px 0">
  ${sectionLabel(doc.paymentsLabel)}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${payments}</table>
</td></tr>
<tr><td style="padding:16px 20px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-radius:6px"><tr><td style="padding:10px 12px">
    ${sectionLabel(doc.summaryLabel)}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${fieldRows(doc.summary)}</table>
  </td></tr></table>
</td></tr>
<tr><td style="padding:16px 20px 20px;font-size:11px;color:${MUTED};line-height:1.5">${doc.notes.map(e).join('<br>')}</td></tr>
</table>`;
}

const documentLinks = (id: string, docs: DocumentView[]) =>
    `<p style="font-size:13px">View, print or download: ${docs
        .map((doc) => `<a href="${e(bookingDocumentUrl(id, doc.number))}">${doc.type === 'receipt' ? 'Receipt' : 'Invoice'} ${e(doc.number)}</a>`)
        .join(' &middot; ')}</p>`;

async function sendWithDocuments(
    booking: Booking,
    receipt: Receipt,
    message: { subject: string; intro: string; shown: DocumentView[]; attached: DocumentView[] }
): Promise<boolean> {
    const ownerEmail = process.env.OWNER_EMAIL;
    if (!booking.guest_email && !ownerEmail) return false;
    const attachments = await Promise.all(
        message.attached.map(async (doc) => ({ filename: doc.filename, content: await renderDocumentPdf(doc) }))
    );
    const body = message.shown.map(documentHtml).join('<div style="height:20px"></div>');
    const ownerCopy = ownerEmail && ownerEmail !== booking.guest_email
        ? sendEmail({ to: ownerEmail, subject: message.subject, html: body, attachments })
        : Promise.resolve(false);
    const guestCopy = booking.guest_email
        ? sendEmail({
            to: booking.guest_email,
            subject: message.subject,
            html: `<div lang="en" style="font-family:Arial,Helvetica,sans-serif;color:${INK};max-width:640px">
${message.intro}
${body}
${booking.source === 'whatsapp' ? '' : documentLinks(booking.id, message.attached)}
${CONTACT_HTML}
</div>`,
            attachments,
        })
        : Promise.resolve(false);
    const [sent] = await Promise.all([guestCopy, ownerCopy]);
    if (sent) await markReceiptEmailed(receipt.receipt_no);
    return sent;
}

/**
 * The booking confirmation: deposit receipt and invoice, shown and attached as PDFs.
 * `booking` must already have its invoice number. Returns false if not sent.
 */
export async function sendDepositReceiptEmail(booking: Booking, receipt: Receipt): Promise<boolean> {
    const bookingUrl = bookingStatusUrl(booking.id);
    const receipts = await getReceipts(booking.id);
    const upToDeposit = receipts.filter((r) => r.kind === 'deposit');
    const receiptDoc = receiptView(booking, receipt, upToDeposit);
    const invoiceDoc = invoiceView(booking, upToDeposit);
    const balance = balanceDue(booking);
    const onlineBooking = await isOnlineBookingOn();

    const intro = `<h2>Your booking is confirmed</h2>
<p>Thank you for booking Tuah Suci Homestay, ${e(booking.guest_name)}. We have received your ${balance > 0 ? 'deposit' : 'full payment'} and your dates are secured.</p>
<p>Receipt <strong>${e(receipt.receipt_no)}</strong> and invoice <strong>${e(invoiceDoc.number)}</strong> are shown below and attached as PDFs.</p>
${
    balance > 0 && onlineBooking && booking.source !== 'whatsapp'
        ? `<p>The <strong>balance of ${formatMoney(balance)}</strong> is due before you collect the keys on check-in day (<strong>${formatDay(booking.check_in)}</strong>).</p>
<p>You can pay it now if you like, but there is no need to: you can also pay on check-in day. Either way, use the button below, which opens your booking page. We will also email you the payment link on the morning of check-in.</p>
${buttonHtml(bookingUrl, `Pay balance ${formatMoney(balance)} (optional)`)}`
        : `${balance > 0 ? `<p>Please contact us on WhatsApp about the remaining <strong>${formatMoney(balance)}</strong>.</p>` : ''}
${booking.source === 'whatsapp' ? '' : buttonHtml(bookingUrl, 'View my booking')}`
}`;

    return sendWithDocuments(booking, receipt, {
        subject: `Booking confirmed: receipt ${receipt.receipt_no} - Tuah Suci Homestay (${formatDay(booking.check_in)})`,
        intro,
        shown: [receiptDoc, invoiceDoc],
        attached: [invoiceDoc, receiptDoc],
    });
}

/** Full payment: the final receipt, shown and attached as a PDF. Returns false if not sent. */
export async function sendBalanceReceiptEmail(booking: Booking, receipt: Receipt): Promise<boolean> {
    const receipts = await getReceipts(booking.id);
    const receiptDoc = receiptView(booking, receipt, receipts);

    const intro = `<h2>Payment complete</h2>
<p>Thank you, ${e(booking.guest_name)}. We have received your balance of ${formatMoney(receipt.amount)}, and your booking is now <strong>paid in full</strong>.</p>
<p>${booking.source === 'whatsapp' ? 'Show this email' : 'Show this email or your booking page'} when you collect the keys. Receipt <strong>${e(receipt.receipt_no)}</strong> is shown below and attached as a PDF.</p>`;

    return sendWithDocuments(booking, receipt, {
        subject: `Paid in full: receipt ${receipt.receipt_no} - Tuah Suci Homestay`,
        intro,
        shown: [receiptDoc],
        attached: [receiptDoc],
    });
}

/** Sends (or re-sends) the email for a receipt, by what it was for. */
export function sendReceiptEmail(booking: Booking, receipt: Receipt): Promise<boolean> {
    return receipt.kind === 'deposit' ? sendDepositReceiptEmail(booking, receipt) : sendBalanceReceiptEmail(booking, receipt);
}
