import type { Booking } from './supabase';
import { invoiceView, receiptView, type Receipt } from './documents';
import { balanceDue } from './pricing';
import { formatDate } from './dateFormat';
import { bookingStatusUrl } from './site';
import { buttonHtml, CONTACT_HTML, escapeHtml, sendEmail } from './email';
import { sendBalanceReceiptEmail, sendDepositReceiptEmail } from './receipt-email';
import { renderDocumentPdf } from './receipt-pdf';
import { getReceipts } from './receipts';
import { isOnlineBookingOn } from './site-settings';

const money = (cents: number) => `RM${(cents / 100).toFixed(2)}`;

/** Turns HTML written for Telegram back into plain text, for the fallback send. */
const htmlToPlainText = (html: string) =>
    html
        .replace(/<a href="([^"]*)">([^<]*)<\/a>/g, '$2: $1')
        .replace(/<[^>]+>/g, '')
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');

/**
 * Sends a Telegram message to the owner. `html` uses Telegram's HTML formatting, so every
 * value in it must go through escapeHtml. If Telegram cannot parse it, the message is sent
 * again as plain text so the owner is never left without it. Returns false if not
 * configured or it failed.
 */
export async function sendTelegram(html: string): Promise<boolean> {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    if (!token || !chatId) return false;
    const send = (body: Record<string, unknown>) =>
        fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, link_preview_options: { is_disabled: true }, ...body }),
        });
    try {
        let response = await send({ text: html, parse_mode: 'HTML' });
        if (response.status === 400) {
            console.error('Telegram rejected HTML, sending as plain text:', await response.text());
            response = await send({ text: htmlToPlainText(html) });
        }
        if (!response.ok) console.error('Telegram error:', response.status, await response.text());
        return response.ok;
    } catch (error) {
        console.error('Telegram error:', error);
        return false;
    }
}

/** Sends the invoice and the receipt for this payment to the same chat as the owner alert. */
export async function sendTelegramPaymentDocuments(booking: Booking, receipt: Receipt): Promise<void> {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    if (!token || !chatId) return;

    try {
        const receipts = await getReceipts(booking.id);
        const payments = receipt.kind === 'deposit' ? receipts.filter((row) => row.kind === 'deposit') : receipts;
        const invoice = invoiceView(booking, payments);
        const paymentReceipt = receiptView(booking, receipt, payments);
        const [invoicePdf, receiptPdf] = await Promise.all([
            renderDocumentPdf(invoice),
            renderDocumentPdf(paymentReceipt),
        ]);

        const form = new FormData();
        form.set('chat_id', chatId);
        form.set('media', JSON.stringify([
            {
                type: 'document',
                media: 'attach://invoice',
                caption: receipt.kind === 'deposit' ? 'Deposit diterima' : 'Bayaran penuh diterima',
            },
            { type: 'document', media: 'attach://receipt' },
        ]));
        form.set('invoice', new Blob([new Uint8Array(invoicePdf)], { type: 'application/pdf' }), invoice.filename);
        form.set('receipt', new Blob([new Uint8Array(receiptPdf)], { type: 'application/pdf' }), paymentReceipt.filename);

        const response = await fetch(`https://api.telegram.org/bot${token}/sendMediaGroup`, {
            method: 'POST',
            body: form,
            signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) {
            console.error(`Receipt ${receipt.receipt_no}: Telegram PDF upload failed (${response.status})`);
        }
    } catch (error) {
        console.error(`Receipt ${receipt.receipt_no}: could not send payment PDFs to Telegram`, error);
    }
}

/**
 * A guest's phone number in the form WhatsApp links need: digits only, with the
 * country code. Malaysian numbers typed locally (012-345 6789, 12-345 6789) get 60.
 * Returns null when the number is too short or long to be real.
 */
export function toWhatsAppNumber(phone: string): string | null {
    let digits = phone.replace(/\D/g, '');
    if (phone.trim().startsWith('+')) {
        // Already international, e.g. +60 12-345 6789 or +65 9123 4567.
    } else if (digits.startsWith('00')) {
        digits = digits.slice(2); // 0060... international dialling prefix
    } else if (digits.startsWith('0')) {
        digits = `60${digits.slice(1)}`; // 012-345 6789
    } else if (digits.startsWith('1') && digits.length >= 9 && digits.length <= 10) {
        digits = `60${digits}`; // 12-345 6789, local number without the leading 0
    }
    return digits.length >= 10 && digits.length <= 15 ? digits : null;
}

/** A link that opens WhatsApp on the owner's phone with a message to the guest ready to send. */
export function whatsAppLink(phone: string, message: string): string | null {
    const number = toWhatsAppNumber(phone);
    return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null;
}

function whatsAppLine(booking: Booking, label: string, message: string): string {
    const link = whatsAppLink(booking.guest_phone, message);
    return link
        ? `📲 <a href="${escapeHtml(link)}">${escapeHtml(label)}</a>`
        : '⚠️ WhatsApp link unavailable. Check the guest’s phone number.';
}

function confirmationWhatsApp(booking: Booking, onlineBooking: boolean): string {
    const balance = balanceDue(booking);
    return [
        `Salam ${booking.guest_name}, terima kasih kerana memilih Tuah Suci Homestay!`,
        '',
        `Tempahan dari *${formatDate(booking.check_in)}* sehingga *${formatDate(booking.check_out)}* (${booking.total_nights} malam). Deposit telah diterima.`,
        ...(balance > 0
            ? [
                  '',
                  onlineBooking
                      ? `Baki ${money(balance)} boleh dibayar online sebelum pengambilan kunci melalui halaman tempahan anda.`
                      : `Baki ${money(balance)} perlu dijelaskan sebelum pengambilan kunci. Hubungi kami melalui WhatsApp untuk uruskan bayaran.`,
              ]
            : []),
        '',
        booking.guest_email
            ? 'Semak pautan tempahan dalam e-mel anda.'
            : 'Semak tempahan dalam pelayar yang anda gunakan ketika membuat tempahan.',
    ].join('\n');
}

function balanceWhatsApp(booking: Booking, onlineBooking: boolean): string {
    return [
        `Salam ${booking.guest_name}! 😊 Selamat datang ke Tuah Suci Homestay.`,
        '',
        onlineBooking && booking.source !== 'whatsapp'
            ? `Boleh bayar baki ${money(balanceDue(booking))} melalui halaman tempahan sebelum ambil kunci.`
            : `Baki ${money(balanceDue(booking))} perlu dijelaskan sebelum ambil kunci. Sila balas mesej ini untuk uruskan bayaran.`,
        '',
        'Terima kasih,',
        'Hadi',
    ].join('\n');
}

/**
 * The last 4 characters of the guest's IC (or passport) number, for checking their card
 * at key handover. Only this part is ever sent anywhere; the full number stays in the
 * database. Separators are ignored so "900101-14-1234" and "900101141234" agree.
 */
function icLastFour(booking: Booking): string {
    const chars = (booking.guest_ic || '').replace(/[^0-9a-z]/gi, '').toUpperCase();
    // A number this short would be shown whole, so show nothing instead.
    return chars.length > 4 ? chars.slice(-4) : '-';
}

/** Booking details for the owner's Telegram messages, HTML-escaped. */
function bookingLines(booking: Booking): string[] {
    return [
        '<b>Guest details</b>',
        `<b>Name:</b> ${escapeHtml(booking.guest_name)}`,
        `<b>IC/passport (last 4):</b> ${escapeHtml(icLastFour(booking))}`,
        `<b>Phone:</b> ${escapeHtml(booking.guest_phone)}`,
        ...(booking.guest_email ? [`<b>Email:</b> ${escapeHtml(booking.guest_email)}`] : []),
        '',
        '<b>Stay</b>',
        `<b>Check-in:</b> ${formatDate(booking.check_in)}`,
        `<b>Check-out:</b> ${formatDate(booking.check_out)}`,
        `<b>Nights:</b> ${booking.total_nights} · <b>Guests:</b> ${booking.guest_count}`,
        '',
        '<b>Payment</b>',
        `<b>Total:</b> ${money(booking.total_amount)}`,
        `<b>Deposit:</b> ${money(booking.deposit_amount)}`,
        `<b>Balance:</b> ${money(balanceDue(booking))} (${booking.balance_status === 'paid' ? 'paid' : 'unpaid'})`,
        '',
        `<b>Booking ID:</b> ${escapeHtml(booking.id)}`,
    ];
}

function detailsTable(rows: [string, string][]): string {
    const cells = rows
        .map(
            ([label, value]) =>
                `<tr><td style="padding:6px 16px 6px 0;color:#666">${label}</td><td style="padding:6px 0"><strong>${escapeHtml(value)}</strong></td></tr>`
        )
        .join('');
    return `<table style="border-collapse:collapse">${cells}</table>`;
}

const payButton = (booking: Booking, label: string) =>
    buttonHtml(bookingStatusUrl(booking.id), label);

/** The owner's line about the receipt: its number, or a warning that it is late. */
function receiptLine(booking: Booking, receipt: Receipt | null, emailed: boolean): string {
    if (!receipt) return '⚠️ Could not issue the receipt. The system will retry tomorrow morning.';
    const invoice = booking.invoice_no ? `Invoice ${escapeHtml(booking.invoice_no)}, ` : '';
    if (!booking.guest_email) return `🧾 ${invoice}Receipt ${escapeHtml(receipt.receipt_no)} available on the guest booking page.`;
    return emailed
        ? `🧾 ${invoice}Receipt ${escapeHtml(receipt.receipt_no)} sent to the guest by email.`
        : `🧾 ${invoice}Receipt ${escapeHtml(receipt.receipt_no)} could not be emailed. The system will retry tomorrow morning.`;
}

/** Emails the guest a receipt, without letting a failure stop the owner's message. */
async function tryReceiptEmail(send: () => Promise<boolean>, receiptNo: string): Promise<boolean> {
    try {
        return await send();
    } catch (error) {
        console.error(`Receipt ${receiptNo}: email failed`, error);
        return false;
    }
}

/** The plain confirmation, for when the receipt could not be issued yet. */
function plainConfirmationEmail(booking: Booking, onlineBooking: boolean): Promise<boolean> {
    if (!booking.guest_email) return Promise.resolve(false);
    const balance = balanceDue(booking);
    const rows: [string, string][] = [
        ['Name', booking.guest_name],
        ['Check-in', formatDate(booking.check_in)],
        ['Check-out', formatDate(booking.check_out)],
        ['Nights', String(booking.total_nights)],
        ['Guests', String(booking.guest_count)],
        ['Total', money(booking.total_amount)],
        ['Deposit (paid)', money(booking.deposit_amount)],
        ...(balance > 0 ? [['Balance', `${money(balance)} (due by check-in)`] as [string, string]] : []),
    ];
    return sendEmail({
        to: booking.guest_email,
        subject: `Booking confirmed - Tuah Suci Homestay (${formatDate(booking.check_in)})`,
        html: `<div lang="en" style="font-family:Arial,sans-serif;color:#183B4E">
<h2>Your booking is confirmed</h2>
<p>Thank you for booking Tuah Suci Homestay. We have received your deposit and your dates are secured. Your receipt and invoice will follow in a separate email.</p>
${detailsTable(rows)}
${
    balance > 0 && onlineBooking
        ? `<p>The <strong>balance of ${money(balance)}</strong> is due before you collect the keys on check-in day (<strong>${formatDate(booking.check_in)}</strong>). You can pay it now if you like, or on check-in day. Paying early is optional.</p>
${payButton(booking, `Pay balance ${money(balance)} (optional)`)}`
        : `${balance > 0 ? `<p>Please contact us on WhatsApp about the remaining <strong>${money(balance)}</strong>.</p>` : ''}
${payButton(booking, 'View my booking')}`
}
${CONTACT_HTML}
</div>`,
    });
}

/**
 * Deposit paid: emails the guest the confirmation with the deposit receipt and invoice
 * when email is provided, then tells the owner on Telegram. `receipt` is null if it could not be
 * issued; the guest then gets a plain confirmation and the morning job issues it later.
 */
export async function notifyBookingPaid(booking: Booking, calendarUpdated: boolean, receipt: Receipt | null): Promise<void> {
    const onlineBooking = await isOnlineBookingOn();
    const emailed = receipt
        ? await tryReceiptEmail(() => sendDepositReceiptEmail(booking, receipt), receipt.receipt_no)
        : false;
    if (booking.guest_email && (!receipt || !emailed)) {
        // Without the receipt email the guest still needs to know the booking is confirmed.
        // (With a receipt, the morning job re-sends the full email as well.)
        await plainConfirmationEmail(booking, onlineBooking);
    }

    const balance = balanceDue(booking);
    await sendTelegram(
        [
            '✅ <b>New booking confirmed</b>',
            `Deposit received: <b>${money(booking.deposit_amount)}</b>`,
            '',
            ...bookingLines(booking),
            '',
            ...(onlineBooking && balance > 0 ? [`The guest can pay the remaining ${money(balance)} online any time before key collection on ${formatDate(booking.check_in)}.`, ''] : []),
            calendarUpdated
                ? '📅 Calendar updated.'
                : '⚠️ Calendar update failed. Please block these dates manually.',
            receiptLine(booking, receipt, emailed),
            '',
            whatsAppLine(booking, `Send confirmation to ${booking.guest_name} via WhatsApp`, confirmationWhatsApp(booking, onlineBooking)),
        ].join('\n')
    );
    if (receipt) await sendTelegramPaymentDocuments(booking, receipt);
}

/** Balance paid: emails the guest the final receipt, and tells the owner the keys can be handed over. */
export async function notifyBalancePaid(booking: Booking, calendarUpdated: boolean, receipt: Receipt | null): Promise<void> {
    const emailed = receipt
        ? await tryReceiptEmail(() => sendBalanceReceiptEmail(booking, receipt), receipt.receipt_no)
        : false;
    await sendTelegram(
        [
            '💰 <b>Balance paid</b>',
            '🔑 <b>Key handover:</b> Verify the guest’s name and the last four characters of their IC or passport before handing over the keys.',
            '',
            ...bookingLines(booking),
            '',
            calendarUpdated ? '📅 Calendar updated.' : '⚠️ Calendar update failed. Please mark the balance as paid manually.',
            receiptLine(booking, receipt, emailed),
        ].join('\n')
    );
    if (receipt) await sendTelegramPaymentDocuments(booking, receipt);
}

/** Check-in morning: emails the guest the link to pay the balance. Returns false if not sent. */
export async function sendBalanceReminder(booking: Booking): Promise<boolean> {
    if (!booking.guest_email) return false;
    const balance = balanceDue(booking);
    return sendEmail({
        to: booking.guest_email,
        subject: `Check-in today at Tuah Suci Homestay — ${money(balance)} balance due`,
        html: `<div lang="en" style="font-family:Arial,sans-serif;color:#183B4E">
<h2>Welcome to Tuah Suci Homestay</h2>
<p>You’re checking in today. Please pay the remaining <strong>${money(balance)}</strong> online before collecting the keys.</p>
${payButton(booking, `Pay balance of ${money(balance)}`)}
${detailsTable([
    ['Name', booking.guest_name],
    ['Check-in', formatDate(booking.check_in)],
    ['Check-out', formatDate(booking.check_out)],
    ['Balance', money(balance)],
])}
${CONTACT_HTML}
</div>`,
    });
}

/** Check-in morning: tells the owner who arrives today and whether each has paid. */
export async function sendCheckInSummary(date: string, bookings: Booking[]): Promise<void> {
    const onlineBooking = await isOnlineBookingOn();
    const entries = bookings.map((booking) => {
        const paid = booking.balance_status === 'paid';
        return [
            `<b>${escapeHtml(booking.guest_name)}</b>`,
            paid ? '✅ <b>Paid in full</b>' : `⏳ <b>Balance due: ${money(balanceDue(booking))}</b>`,
            `<b>IC/passport (last 4):</b> ${escapeHtml(icLastFour(booking))}`,
            `<b>Guests:</b> ${booking.guest_count} · <b>Nights:</b> ${booking.total_nights}`,
            ...(!paid
                ? [
                      `<b>Phone:</b> ${escapeHtml(booking.guest_phone)}`,
                      whatsAppLine(booking, 'Send payment reminder via WhatsApp', balanceWhatsApp(booking, onlineBooking)),
                  ]
                : []),
        ].join('\n');
    });
    await sendTelegram(
        [
            `🔑 <b>Today’s check-ins (${bookings.length})</b> · ${formatDate(date)}`,
            ...entries,
            '<b>Before handing over keys</b>\nConfirm full payment and check the guest’s name and the last four characters of their IC or passport. You’ll receive an alert when the balance is paid.',
        ].join('\n\n')
    );
}

/** A payment arrived after the hold lapsed and the dates were taken by someone else. */
export async function notifyRefundNeeded(booking: Booking): Promise<void> {
    await sendTelegram(
        [
            '🚨 <b>Refund required</b>',
            'Payment arrived after the hold expired and another guest booked the dates.',
            '',
            ...bookingLines(booking),
            `CHIP purchase: ${escapeHtml(String(booking.chip_purchase_id))}`,
        ].join('\n')
    );
}
