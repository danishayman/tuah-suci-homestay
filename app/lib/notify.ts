import type { Booking } from './supabase';
import { balanceDue } from './pricing';
import { statusUrl } from './site';

const money = (cents: number) => `RM${(cents / 100).toFixed(2)}`;

const escapeHtml = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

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
        : `⚠️ Nombor telefon ${escapeHtml(booking.guest_phone)} tidak sah untuk WhatsApp - salin mesej di bawah dan hantar secara manual.`;
    return `${send}\n📋 Mesej untuk tetamu (tekan untuk salin):\n<pre>${escapeHtml(message)}</pre>`;
}

function confirmationWhatsApp(booking: Booking): string {
    const balance = balanceDue(booking);
    return [
        `Salam ${booking.guest_name}, terima kasih kerana menempah Tuah Suci Homestay.`,
        '',
        `Tempahan anda pada ${booking.check_in} hingga ${booking.check_out} (${booking.total_nights} malam) telah disahkan. Deposit ${money(booking.deposit_amount)} telah diterima.`,
        ...(balance > 0
            ? ['', `Baki ${money(balance)} perlu dibayar dalam talian pada hari daftar masuk, sebelum mengambil kunci. Pautan bayaran akan dihantar pada pagi itu.`]
            : []),
        '',
        `Butiran tempahan anda: ${statusUrl(booking.id)}`,
    ].join('\n');
}

function balanceWhatsApp(booking: Booking): string {
    return [
        `Salam ${booking.guest_name}, hari ini tarikh daftar masuk anda di Tuah Suci Homestay.`,
        '',
        `Sila bayar baki ${money(balanceDue(booking))} di pautan ini sebelum mengambil kunci:`,
        statusUrl(booking.id),
        '',
        'Terima kasih!',
    ].join('\n');
}

async function sendEmail(message: { to: string; bcc?: string; subject: string; html: string }): Promise<boolean> {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!apiKey || !from) return false;
    try {
        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ from, ...message }),
        });
        if (!response.ok) console.error('Resend error:', response.status, await response.text());
        return response.ok;
    } catch (error) {
        console.error('Resend error:', error);
        return false;
    }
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
        `Emel: ${escapeHtml(booking.guest_email)}`,
        `Daftar masuk: ${booking.check_in}`,
        `Daftar keluar: ${booking.check_out}`,
        `Malam: ${booking.total_nights}`,
        `Tetamu: ${booking.guest_count}`,
        `Jumlah: ${money(booking.total_amount)}`,
        `Deposit: ${money(booking.deposit_amount)}`,
        `Baki: ${money(balanceDue(booking))} (${booking.balance_status === 'paid' ? 'DIBAYAR' : 'belum dibayar'})`,
        `ID: ${booking.id}`,
        `Pautan tetamu: ${statusUrl(booking.id)}`,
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

function payButton(booking: Booking, label: string): string {
    return `<p style="margin:24px 0"><a href="${statusUrl(booking.id)}" style="background:#183B4E;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">${label}</a></p>`;
}

const CONTACT = '<p>Sebarang pertanyaan, hubungi kami di WhatsApp: <a href="https://wa.me/60175240056">+60 17-524 0056</a>.</p>';

/** Tells the owner (Telegram) and the guest (email, owner on bcc) that a deposit is paid. */
export async function notifyBookingPaid(booking: Booking, calendarUpdated: boolean): Promise<void> {
    const balance = balanceDue(booking);
    const ownerText = [
        `✅ Tempahan baharu - DEPOSIT ${money(booking.deposit_amount)} DIBAYAR`,
        '',
        ...bookingLines(booking),
        '',
        ...(balance > 0 ? [`Baki ${money(balance)} dibayar dalam talian pada hari daftar masuk (${booking.check_in}).`] : []),
        calendarUpdated
            ? '📅 Kalendar telah dikemas kini.'
            : '⚠️ Kalendar GAGAL dikemas kini - sila tanda tarikh ini secara manual.',
        '',
        whatsAppLine(booking, `Hantar pengesahan kepada ${booking.guest_name} di WhatsApp`, confirmationWhatsApp(booking)),
    ].join('\n');

    const rows: [string, string][] = [
        ['Nama', booking.guest_name],
        ['Daftar masuk', booking.check_in],
        ['Daftar keluar', booking.check_out],
        ['Bilangan malam', String(booking.total_nights)],
        ['Bilangan tetamu', String(booking.guest_count)],
        ['Jumlah', money(booking.total_amount)],
        ['Deposit dibayar', money(booking.deposit_amount)],
        ...(balance > 0 ? [['Baki', `${money(balance)} (pada hari daftar masuk)`] as [string, string]] : []),
        ['ID tempahan', booking.id],
    ];

    const balanceHtml =
        balance > 0
            ? `<p><strong>Baki ${money(balance)}</strong> perlu dibayar secara dalam talian pada hari daftar masuk (<strong>${booking.check_in}</strong>), sebelum kunci diserahkan. Butang pembayaran akan dibuka pada hari tersebut di halaman tempahan anda, dan kami akan menghantar peringatan melalui emel pada pagi itu.</p>
${payButton(booking, 'Lihat tempahan saya')}
<p style="color:#666;font-size:13px">Deposit ${money(booking.deposit_amount)} tidak akan dikembalikan sekiranya tempahan dibatalkan.</p>`
            : '';

    await Promise.all([
        sendTelegram(ownerText),
        sendEmail({
            to: booking.guest_email,
            bcc: process.env.OWNER_EMAIL || undefined,
            subject: `Tempahan disahkan - Tuah Suci Homestay (${booking.check_in})`,
            html: `<div style="font-family:Arial,sans-serif;color:#183B4E">
<h2>Tempahan anda telah disahkan</h2>
<p>Terima kasih kerana menempah Tuah Suci Homestay. Deposit anda telah diterima dan tarikh anda telah dikhaskan.</p>
${detailsTable(rows)}
${balanceHtml}
${CONTACT}
</div>`,
        }),
    ]);
}

/** Tells the owner the balance is paid, so the keys can be handed over. */
export async function notifyBalancePaid(booking: Booking, calendarUpdated: boolean): Promise<void> {
    await sendTelegram(
        [
            `💰 BAKI DIBAYAR - ${escapeHtml(booking.guest_name)} boleh ambil kunci`,
            '',
            ...bookingLines(booking),
            '',
            calendarUpdated ? '📅 Kalendar telah dikemas kini.' : '⚠️ Kalendar tidak dikemas kini.',
        ].join('\n')
    );
}

/** Check-in morning: emails the guest the link to pay the balance. Returns false if not sent. */
export async function sendBalanceReminder(booking: Booking): Promise<boolean> {
    const balance = balanceDue(booking);
    return sendEmail({
        to: booking.guest_email,
        subject: `Hari ini daftar masuk - bayar baki ${money(balance)} (Tuah Suci Homestay)`,
        html: `<div style="font-family:Arial,sans-serif;color:#183B4E">
<h2>Selamat datang ke Tuah Suci Homestay</h2>
<p>Hari ini tarikh daftar masuk anda. Sila bayar baki <strong>${money(balance)}</strong> secara dalam talian sebelum mengambil kunci.</p>
${payButton(booking, `Bayar baki ${money(balance)}`)}
${detailsTable([
    ['Nama', booking.guest_name],
    ['Daftar masuk', booking.check_in],
    ['Daftar keluar', booking.check_out],
    ['Baki', money(balance)],
])}
${CONTACT}
</div>`,
    });
}

/** Check-in morning: tells the owner who arrives today and whether each has paid. */
export async function sendCheckInSummary(date: string, bookings: Booking[]): Promise<void> {
    const lines = bookings.map((b) =>
        b.balance_status === 'paid'
            ? `✅ ${escapeHtml(b.guest_name)} (${b.guest_count} org, ${b.total_nights} malam) - IC ${escapeHtml(icLastFour(b))} - LUNAS`
            : [
                  `⏳ ${escapeHtml(b.guest_name)} (${b.guest_count} org, ${b.total_nights} malam) - IC ${escapeHtml(icLastFour(b))} - baki ${money(balanceDue(b))} belum dibayar - ${escapeHtml(b.guest_phone)}`,
                  `   Pautan bayaran: ${statusUrl(b.id)}`,
                  `   ${whatsAppLine(b, `Hantar pautan bayaran kepada ${b.guest_name} di WhatsApp`, balanceWhatsApp(b))}`,
                  '',
              ].join('\n')
    );
    await sendTelegram(
        [
            `🔑 Daftar masuk hari ini (${date}): ${bookings.length}`,
            '',
            ...lines,
            '',
            'Serahkan kunci selepas baki dibayar, dan semak nama serta 4 digit akhir pada kad IC tetamu. Anda akan menerima mesej apabila baki dibayar.',
        ].join('\n')
    );
}

/** A payment arrived after the hold lapsed and the dates were taken by someone else. */
export async function notifyRefundNeeded(booking: Booking): Promise<void> {
    await sendTelegram(
        [
            '🚨 BAYARAN DITERIMA TETAPI TARIKH SUDAH DITEMPAH - perlu bayar balik',
            '',
            ...bookingLines(booking),
            `CHIP purchase: ${escapeHtml(String(booking.chip_purchase_id))}`,
        ].join('\n')
    );
}
