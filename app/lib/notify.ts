import type { Booking } from './supabase';
import { balanceDue } from './pricing';
import { statusUrl } from './site';

const money = (cents: number) => `RM${(cents / 100).toFixed(2)}`;

const escapeHtml = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Sends a Telegram message to the owner. Returns false if not configured or it failed. */
export async function sendTelegram(text: string): Promise<boolean> {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    if (!token || !chatId) return false;
    try {
        const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text }),
        });
        if (!response.ok) console.error('Telegram error:', response.status, await response.text());
        return response.ok;
    } catch (error) {
        console.error('Telegram error:', error);
        return false;
    }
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

function bookingLines(booking: Booking): string[] {
    return [
        `Nama: ${booking.guest_name}`,
        `Telefon: ${booking.guest_phone}`,
        `Emel: ${booking.guest_email}`,
        `Daftar masuk: ${booking.check_in}`,
        `Daftar keluar: ${booking.check_out}`,
        `Malam: ${booking.total_nights}`,
        `Tetamu: ${booking.guest_count}`,
        `Jumlah: ${money(booking.total_amount)}`,
        `Deposit: ${money(booking.deposit_amount)}`,
        `Baki: ${money(balanceDue(booking))} (${booking.balance_status === 'paid' ? 'DIBAYAR' : 'belum dibayar'})`,
        `ID: ${booking.id}`,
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
            `💰 BAKI DIBAYAR - ${booking.guest_name} boleh ambil kunci`,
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
            ? `✅ ${b.guest_name} (${b.guest_count} org, ${b.total_nights} malam) - LUNAS`
            : `⏳ ${b.guest_name} (${b.guest_count} org, ${b.total_nights} malam) - baki ${money(balanceDue(b))} belum dibayar - ${b.guest_phone}`
    );
    await sendTelegram(
        [
            `🔑 Daftar masuk hari ini (${date}): ${bookings.length}`,
            '',
            ...lines,
            '',
            'Serahkan kunci selepas baki dibayar. Anda akan menerima mesej apabila baki dibayar.',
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
            `CHIP purchase: ${booking.chip_purchase_id}`,
        ].join('\n')
    );
}
