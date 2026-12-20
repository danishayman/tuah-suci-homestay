import type { Booking } from './supabase';
import type { Receipt } from './documents';
import { balanceDue } from './pricing';
import { formatDate } from './dateFormat';
import { statusUrl } from './site';
import { BUSINESS, whatsAppUrl } from './business';
import { buttonHtml, CONTACT_HTML, escapeHtml, sendEmail } from './email';
import { sendBalanceReceiptEmail, sendDepositReceiptEmail } from './receipt-email';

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

/**
 * The message for the guest, for the owner to send on WhatsApp: a tap-to-send link that
 * opens WhatsApp with it ready, and the full text in a block Telegram lets you copy, for
 * pasting by hand (or when the guest's number cannot be turned into a link).
 */
function whatsAppLine(booking: Booking, label: string, message: string): string {
    const link = whatsAppLink(booking.guest_phone, message);
    const send = link
        ? `📲 <a href="${escapeHtml(link)}">${escapeHtml(label)}</a>`
        : `⚠️ Nombor ${escapeHtml(booking.guest_phone)} tak boleh guna untuk WhatsApp - copy mesej bawah ni dan hantar sendiri.`;
    return `${send}\n📋 Mesej untuk tetamu (tekan untuk copy):\n<pre>${escapeHtml(message)}</pre>`;
}

function confirmationWhatsApp(booking: Booking): string {
    const balance = balanceDue(booking);
    return [
        `Salam ${booking.guest_name}, terima kasih sebab book Tuah Suci Homestay!`,
        '',
        `Booking ${formatDate(booking.check_in)} sampai ${formatDate(booking.check_out)} (${booking.total_nights} malam) dah confirm. Deposit ${money(booking.deposit_amount)} dah masuk.`,
        ...(balance > 0
            ? [
                  '',
                  `Baki ${money(balance)} boleh bayar online bila-bila masa kat link bawah ni. Tak wajib bayar awal - boleh juga bayar masa hari check-in, sebelum ambil kunci.`,
              ]
            : []),
        '',
        `Detail booking & bayar baki: ${statusUrl(booking.id)}`,
    ].join('\n');
}

function balanceWhatsApp(booking: Booking): string {
    return [
        `Salam ${booking.guest_name}, hari ni hari check-in kat Tuah Suci Homestay!`,
        '',
        `Boleh bayar baki ${money(balanceDue(booking))} kat link ni dulu sebelum ambil kunci:`,
        statusUrl(booking.id),
        '',
        'Terima kasih!',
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
        `Nama: ${escapeHtml(booking.guest_name)}`,
        `IC (4 akhir): ${escapeHtml(icLastFour(booking))}`,
        `Telefon: ${escapeHtml(booking.guest_phone)}`,
        `Email: ${escapeHtml(booking.guest_email)}`,
        `Check-in: ${formatDate(booking.check_in)}`,
        `Check-out: ${formatDate(booking.check_out)}`,
        `Malam: ${booking.total_nights}`,
        `Tetamu: ${booking.guest_count}`,
        `Total: ${money(booking.total_amount)}`,
        `Deposit: ${money(booking.deposit_amount)}`,
        `Baki: ${money(balanceDue(booking))} (${booking.balance_status === 'paid' ? 'DAH BAYAR' : 'belum bayar'})`,
        `ID: ${booking.id}`,
        `Link tetamu (detail & bayar baki): ${statusUrl(booking.id)}`,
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

const payButton = (booking: Booking, label: string) => buttonHtml(statusUrl(booking.id), label);

/** The owner's line about the receipt: its number, or a warning that it is late. */
function receiptLine(booking: Booking, receipt: Receipt | null, emailed: boolean): string {
    if (!receipt) return '⚠️ Resit TAK JADI - sistem cuba lagi esok pagi.';
    const invoice = booking.invoice_no ? `Invois ${escapeHtml(booking.invoice_no)}, ` : '';
    return emailed
        ? `🧾 ${invoice}Resit ${escapeHtml(receipt.receipt_no)} - dah email kat tetamu.`
        : `🧾 ${invoice}Resit ${escapeHtml(receipt.receipt_no)} - email TAK SAMPAI, sistem cuba lagi esok pagi.`;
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
function plainConfirmationEmail(booking: Booking): Promise<boolean> {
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
        bcc: process.env.OWNER_EMAIL || undefined,
        subject: `Booking confirmed - Tuah Suci Homestay (${formatDate(booking.check_in)})`,
        html: `<div lang="en" style="font-family:Arial,sans-serif;color:#183B4E">
<h2>Your booking is confirmed</h2>
<p>Thank you for booking Tuah Suci Homestay. We have received your deposit and your dates are secured. Your receipt and invoice will follow in a separate email.</p>
${detailsTable(rows)}
${
    balance > 0
        ? `<p>The <strong>balance of ${money(balance)}</strong> is due before you collect the keys on check-in day (<strong>${formatDate(booking.check_in)}</strong>). You can pay it now if you like, or on check-in day. Paying early is optional.</p>
${payButton(booking, `Pay balance ${money(balance)} (optional)`)}`
        : payButton(booking, 'View my booking')
}
<p>Any questions? Reply to this email or WhatsApp us at <a href="${whatsAppUrl}">${escapeHtml(BUSINESS.phone)}</a>.</p>
</div>`,
    });
}

/**
 * Deposit paid: emails the guest the confirmation with the deposit receipt and invoice
 * (owner on bcc), then tells the owner on Telegram. `receipt` is null if it could not be
 * issued; the guest then gets a plain confirmation and the morning job issues it later.
 */
export async function notifyBookingPaid(booking: Booking, calendarUpdated: boolean, receipt: Receipt | null): Promise<void> {
    const emailed = receipt
        ? await tryReceiptEmail(() => sendDepositReceiptEmail(booking, receipt), receipt.receipt_no)
        : false;
    if (!receipt || !emailed) {
        // Without the receipt email the guest still needs to know the booking is confirmed.
        // (With a receipt, the morning job re-sends the full email as well.)
        await plainConfirmationEmail(booking);
    }

    const balance = balanceDue(booking);
    await sendTelegram(
        [
            `✅ Booking baru - DEPOSIT ${money(booking.deposit_amount)} DAH MASUK`,
            '',
            ...bookingLines(booking),
            '',
            ...(balance > 0 ? [`Baki ${money(balance)} tetamu boleh bayar online bila-bila masa, paling lewat masa check-in (${formatDate(booking.check_in)}).`] : []),
            calendarUpdated
                ? '📅 Kalendar dah update.'
                : '⚠️ Kalendar TAK UPDATE - tolong tanda tarikh ni sendiri.',
            receiptLine(booking, receipt, emailed),
            '',
            whatsAppLine(booking, `Hantar confirmation kat ${booking.guest_name} di WhatsApp`, confirmationWhatsApp(booking)),
        ].join('\n')
    );
}

/** Balance paid: emails the guest the final receipt, and tells the owner the keys can be handed over. */
export async function notifyBalancePaid(booking: Booking, calendarUpdated: boolean, receipt: Receipt | null): Promise<void> {
    const emailed = receipt
        ? await tryReceiptEmail(() => sendBalanceReceiptEmail(booking, receipt), receipt.receipt_no)
        : false;
    await sendTelegram(
        [
            `💰 BAKI DAH BAYAR - ${escapeHtml(booking.guest_name)} boleh ambil kunci`,
            '',
            ...bookingLines(booking),
            '',
            calendarUpdated ? '📅 Kalendar dah update.' : '⚠️ Kalendar tak update.',
            receiptLine(booking, receipt, emailed),
        ].join('\n')
    );
}

/** Check-in morning: emails the guest the link to pay the balance. Returns false if not sent. */
export async function sendBalanceReminder(booking: Booking): Promise<boolean> {
    const balance = balanceDue(booking);
    return sendEmail({
        to: booking.guest_email,
        subject: `Hari ni check-in! Bayar baki ${money(balance)} (Tuah Suci Homestay)`,
        html: `<div style="font-family:Arial,sans-serif;color:#183B4E">
<h2>Selamat datang ke Tuah Suci Homestay</h2>
<p>Hari ni hari check-in! Bayar baki <strong>${money(balance)}</strong> online dulu sebelum ambil kunci ya.</p>
${payButton(booking, `Bayar baki ${money(balance)}`)}
${detailsTable([
    ['Nama', booking.guest_name],
    ['Check-in', formatDate(booking.check_in)],
    ['Check-out', formatDate(booking.check_out)],
    ['Baki', money(balance)],
])}
${CONTACT_HTML}
</div>`,
    });
}

/** Check-in morning: tells the owner who arrives today and whether each has paid. */
export async function sendCheckInSummary(date: string, bookings: Booking[]): Promise<void> {
    const lines = bookings.map((b) =>
        b.balance_status === 'paid'
            ? `✅ ${escapeHtml(b.guest_name)} (${b.guest_count} org, ${b.total_nights} malam) - IC ${escapeHtml(icLastFour(b))} - FULL PAID`
            : [
                  `⏳ ${escapeHtml(b.guest_name)} (${b.guest_count} org, ${b.total_nights} malam) - IC ${escapeHtml(icLastFour(b))} - baki ${money(balanceDue(b))} belum bayar - ${escapeHtml(b.guest_phone)}`,
                  `   Link bayaran: ${statusUrl(b.id)}`,
                  `   ${whatsAppLine(b, `Hantar link bayaran kat ${b.guest_name} di WhatsApp`, balanceWhatsApp(b))}`,
                  '',
              ].join('\n')
    );
    await sendTelegram(
        [
            `🔑 Check-in hari ni (${formatDate(date)}): ${bookings.length}`,
            '',
            ...lines,
            '',
            'Bagi kunci lepas baki dah bayar, dan cek nama dengan 4 digit akhir IC tetamu. Nanti ada mesej bila baki dah masuk.',
        ].join('\n')
    );
}

/** A payment arrived after the hold lapsed and the dates were taken by someone else. */
export async function notifyRefundNeeded(booking: Booking): Promise<void> {
    await sendTelegram(
        [
            '🚨 DUIT DAH MASUK TAPI TARIKH DAH ORANG LAIN AMBIK - kena refund',
            '',
            ...bookingLines(booking),
            `CHIP purchase: ${escapeHtml(String(booking.chip_purchase_id))}`,
        ].join('\n')
    );
}
