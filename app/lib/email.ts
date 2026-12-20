// Email through Resend. SERVER ONLY.
import { BUSINESS, whatsAppUrl } from './business';

export const escapeHtml = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export type EmailAttachment = { filename: string; content: Buffer };

export type EmailMessage = {
    to: string;
    bcc?: string;
    subject: string;
    html: string;
    attachments?: EmailAttachment[];
};

/** Sends one email. Returns false if email is not configured or Resend refused it. */
export async function sendEmail({ attachments, ...message }: EmailMessage): Promise<boolean> {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!apiKey || !from) return false;
    try {
        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                from,
                reply_to: BUSINESS.supportEmail,
                ...message,
                ...(attachments?.length
                    ? {
                          attachments: attachments.map((file) => ({
                              filename: file.filename,
                              content: file.content.toString('base64'),
                          })),
                      }
                    : {}),
            }),
        });
        if (!response.ok) console.error('Resend error:', response.status, await response.text());
        return response.ok;
    } catch (error) {
        console.error('Resend error:', error);
        return false;
    }
}

/** A button-style link for emails. `href` must be a URL we built, `label` plain text. */
export const buttonHtml = (href: string, label: string) =>
    `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="background:#183B4E;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">${escapeHtml(label)}</a></p>`;

export const CONTACT_HTML =
    `<p>Ada soalan? Balas e-mel ini atau hubungi kami melalui WhatsApp di <a href="${whatsAppUrl}">${BUSINESS.phone}</a>.</p>`;
