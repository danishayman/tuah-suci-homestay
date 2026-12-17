import type { Booking } from './supabase';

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
        `ID: ${booking.id}`,
    ];
}

/** Tells the owner (Telegram) and the guest (email, owner on bcc) that a booking is paid. */
export async function notifyBookingPaid(booking: Booking, calendarUpdated: boolean): Promise<void> {
    const ownerText = [
        '✅ Tempahan baharu DIBAYAR - Tuah Suci Homestay',
        '',
        ...bookingLines(booking),
        '',
        calendarUpdated
            ? '📅 Kalendar telah dikemas kini.'
            : '⚠️ Kalendar GAGAL dikemas kini - sila tanda tarikh ini secara manual.',
    ].join('\n');

    const rows = [
        ['Nama', booking.guest_name],
        ['Daftar masuk', booking.check_in],
        ['Daftar keluar', booking.check_out],
        ['Bilangan malam', String(booking.total_nights)],
        ['Bilangan tetamu', String(booking.guest_count)],
        ['Jumlah dibayar', money(booking.total_amount)],
        ['ID tempahan', booking.id],
    ]
        .map(
            ([label, value]) =>
                `<tr><td style="padding:6px 16px 6px 0;color:#666">${label}</td><td style="padding:6px 0"><strong>${escapeHtml(value)}</strong></td></tr>`
        )
        .join('');

    await Promise.all([
        sendTelegram(ownerText),
        sendEmail({
            to: booking.guest_email,
            bcc: process.env.OWNER_EMAIL || undefined,
            subject: `Tempahan disahkan - Tuah Suci Homestay (${booking.check_in})`,
            html: `<div style="font-family:Arial,sans-serif;color:#183B4E">
<h2>Tempahan anda telah disahkan</h2>
<p>Terima kasih kerana menempah Tuah Suci Homestay. Pembayaran anda telah diterima.</p>
<table style="border-collapse:collapse">${rows}</table>
<p>Sebarang pertanyaan, hubungi kami di WhatsApp: <a href="https://wa.me/60175240056">+60 17-524 0056</a>.</p>
</div>`,
        }),
    ]);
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
