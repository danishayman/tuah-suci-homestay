// Guest emails that carry invoices and receipts: shown in the email, attached as PDFs,
// and linked to the printable page. SERVER ONLY.
import type { Booking } from './supabase';
import { BUSINESS } from './business';
import { invoiceView, receiptView, formatMoney, formatDay, type DocumentView, type Field, type Label } from './documents';
import { getReceipts, markReceiptEmailed, type Receipt } from './receipts';
import { renderDocumentPdf } from './receipt-pdf';
import { buttonHtml, CONTACT_HTML, escapeHtml, sendEmail } from './email';
import { balanceDue } from './pricing';
import { documentUrl, statusUrl } from './site';

const INK = '#183B4E';
const MUTED = '#4D6270';
const FAINT = '#7F909B';
const LINE = '#E3DCCB';
const CREAM = '#F8F4EA';

const e = escapeHtml;

const labelHtml = (label: Label, size = 12) =>
    `${e(label.ms)}<br><span style="color:${FAINT};font-size:${size - 2}px">${e(label.en)}</span>`;

const fieldRows = (fields: Field[]) =>
    fields
        .map(
            (field) =>
                `<tr><td style="padding:4px 12px 4px 0;color:${MUTED};font-size:12px;vertical-align:top">${labelHtml(field.label)}</td>` +
                `<td style="padding:4px 0;text-align:right;font-size:13px;vertical-align:top;word-break:break-all;${field.strong ? 'font-weight:bold' : ''}">${e(field.value)}</td></tr>`
        )
        .join('');

const sectionLabel = (label: Label) =>
    `<div style="font-size:11px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:${MUTED};margin:0 0 6px">${e(label.ms)} <span style="font-weight:normal;color:${FAINT}">/ ${e(label.en)}</span></div>`;

/** An invoice or receipt as email HTML: tables and inline styles only, readable in any mail app. */
export function documentHtml(doc: DocumentView): string {
    const tone = doc.status.paid ? '#2D6A4F' : '#8C5A0F';
    const items = doc.items
        .map(
            (item) =>
                `<tr><td style="padding:8px 8px 8px 0;border-bottom:1px solid ${LINE};font-size:13px"><strong>${e(item.description.ms)}</strong> <span style="color:${FAINT}">/ ${e(item.description.en)}</span><br><span style="color:${MUTED};font-size:12px">${e(item.detail)}</span></td>` +
                `<td style="padding:8px 0;border-bottom:1px solid ${LINE};font-size:13px;text-align:right;white-space:nowrap">${e(item.quantity)}</td>` +
                `<td style="padding:8px 0 8px 12px;border-bottom:1px solid ${LINE};font-size:13px;text-align:right;white-space:nowrap">${e(item.amount)}</td></tr>`
        )
        .join('');
    const totals = doc.totals
        .map(
            (field) =>
                `<tr><td colspan="2" style="padding:8px 0;text-align:right;color:${MUTED};font-size:12px">${e(field.label.ms)} / ${e(field.label.en)}</td>` +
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
                `<td style="padding:10px 12px;vertical-align:top"><span style="color:${FAINT};font-size:11px">${e(field.label.ms)} / ${e(field.label.en)}</span><br><strong style="font-size:14px">${e(field.value)}</strong></td>`
        )
        .join('');

    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;border:1px solid ${LINE};border-radius:8px;border-collapse:separate;color:${INK};font-family:Arial,Helvetica,sans-serif">
<tr><td style="padding:20px 20px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td style="vertical-align:top;font-size:12px;color:${MUTED};line-height:1.5">
      <div style="font-size:18px;font-weight:bold;color:${INK}">${e(BUSINESS.tradingName)}</div>
      <strong style="color:${INK}">${e(BUSINESS.legalName)}</strong><br>
      No. SSM: ${e(BUSINESS.registrationNo)}<br>
      ${BUSINESS.addressLines.map(e).join('<br>')}<br>
      Tel/WhatsApp: ${e(BUSINESS.phone)}
    </td>
    <td style="vertical-align:top;text-align:right">
      <div style="font-size:24px;font-weight:bold;letter-spacing:2px">${e(doc.title.ms)}</div>
      <div style="font-size:11px;color:${FAINT};letter-spacing:2px">${e(doc.title.en)}</div>
      <div style="display:inline-block;margin-top:8px;padding:4px 8px;border:1px solid ${tone};border-radius:4px;color:${tone};font-size:11px;font-weight:bold">${e(doc.status.label.ms)}<br><span style="font-weight:normal;font-size:10px">${e(doc.status.label.en)}</span></div>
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
    <tr><th style="text-align:left;font-size:11px;color:${MUTED};border-bottom:1px solid ${INK};padding:0 0 6px">${labelHtml({ ms: 'Perkara', en: 'Description' }, 11)}</th>
        <th style="text-align:right;font-size:11px;color:${MUTED};border-bottom:1px solid ${INK};padding:0 0 6px">${labelHtml({ ms: 'Kuantiti', en: 'Qty' }, 11)}</th>
        <th style="text-align:right;font-size:11px;color:${MUTED};border-bottom:1px solid ${INK};padding:0 0 6px 12px">${labelHtml({ ms: 'Amaun', en: 'Amount' }, 11)}</th></tr>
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

const documentLinks = (booking: Booking, docs: DocumentView[]) =>
    `<p style="font-size:13px">Tengok, print atau download: ${docs
        .map((doc) => `<a href="${e(documentUrl(booking.id, doc.number))}">${doc.type === 'receipt' ? 'Resit' : 'Invois'} ${e(doc.number)}</a>`)
        .join(' &middot; ')}</p>`;

async function sendWithDocuments(
    booking: Booking,
    receipt: Receipt,
    message: { subject: string; intro: string; shown: DocumentView[]; attached: DocumentView[] }
): Promise<boolean> {
    const attachments = await Promise.all(
        message.attached.map(async (doc) => ({ filename: doc.filename, content: await renderDocumentPdf(doc) }))
    );
    const sent = await sendEmail({
        to: booking.guest_email,
        bcc: process.env.OWNER_EMAIL || undefined,
        subject: message.subject,
        html: `<div style="font-family:Arial,Helvetica,sans-serif;color:${INK};max-width:640px">
${message.intro}
${message.shown.map(documentHtml).join('<div style="height:20px"></div>')}
${documentLinks(booking, message.attached)}
${CONTACT_HTML}
</div>`,
        attachments,
    });
    if (sent) await markReceiptEmailed(receipt.receipt_no);
    return sent;
}

/**
 * The booking confirmation: deposit receipt and invoice, shown and attached as PDFs.
 * `booking` must already have its invoice number. Returns false if not sent.
 */
export async function sendDepositReceiptEmail(booking: Booking, receipt: Receipt): Promise<boolean> {
    const receipts = await getReceipts(booking.id);
    const upToDeposit = receipts.filter((r) => r.kind === 'deposit');
    const receiptDoc = receiptView(booking, receipt, upToDeposit);
    const invoiceDoc = invoiceView(booking, upToDeposit);
    const balance = balanceDue(booking);

    const intro = `<h2>Booking dah confirm!</h2>
<p>Terima kasih sebab book Tuah Suci Homestay. Deposit dah masuk dan tarikh dah lock untuk you.</p>
<p>Resit <strong>${e(receipt.receipt_no)}</strong> dan invois <strong>${e(invoiceDoc.number)}</strong> ada kat bawah, dan ada sekali dalam PDF.</p>
${
    balance > 0
        ? `<p><strong>Baki ${formatMoney(balance)}</strong> bayar online masa hari check-in (<strong>${formatDay(booking.check_in)}</strong>), sebelum ambil kunci. Butang bayar akan keluar kat page booking hari tu, dan kami email reminder pagi tu.</p>`
        : ''
}
${buttonHtml(statusUrl(booking.id), 'Tengok booking saya')}`;

    return sendWithDocuments(booking, receipt, {
        subject: `Booking confirm! Resit ${receipt.receipt_no} - Tuah Suci Homestay (${formatDay(booking.check_in)})`,
        intro,
        shown: [receiptDoc, invoiceDoc],
        attached: [invoiceDoc, receiptDoc],
    });
}

/** Full payment: the final receipt, shown and attached as a PDF. Returns false if not sent. */
export async function sendBalanceReceiptEmail(booking: Booking, receipt: Receipt): Promise<boolean> {
    const receipts = await getReceipts(booking.id);
    const receiptDoc = receiptView(booking, receipt, receipts);

    const intro = `<h2>Dah bayar penuh!</h2>
<p>Terima kasih, ${e(booking.guest_name)}. Baki ${formatMoney(receipt.amount)} dah masuk, booking ni sekarang <strong>full paid</strong>.</p>
<p>Tunjuk email ni atau page booking masa ambil kunci. Resit <strong>${e(receipt.receipt_no)}</strong> ada kat bawah dan ada sekali dalam PDF.</p>`;

    return sendWithDocuments(booking, receipt, {
        subject: `Dah bayar penuh! Resit ${receipt.receipt_no} - Tuah Suci Homestay`,
        intro,
        shown: [receiptDoc],
        attached: [receiptDoc],
    });
}

/** Sends (or re-sends) the email for a receipt, by what it was for. */
export function sendReceiptEmail(booking: Booking, receipt: Receipt): Promise<boolean> {
    return receipt.kind === 'deposit' ? sendDepositReceiptEmail(booking, receipt) : sendBalanceReceiptEmail(booking, receipt);
}
