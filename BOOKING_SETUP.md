# Booking, payment and notification setup

## How it works

Guests pay in two parts, both online through CHIP:

- **Deposit, when booking.** RM50 for 1-3 nights, plus RM50 for each night after the third (4 nights RM100, 5 nights RM150, 7 nights RM250). Non-refundable, and deducted from the total. Paying it confirms the booking. The rule is `depositFor()` in `app/lib/pricing.ts`.
- **Balance (total minus deposit), from check-in day until check-out day.** Keys are handed over once it is paid.

1. The guest picks dates on `/booking`. `POST /api/create-booking` checks Supabase and Google Calendar, saves a `pending` booking that holds the dates for 15 minutes, and creates a CHIP purchase for the **deposit** that stops accepting payment when the hold ends.
2. The guest pays on CHIP's page. CHIP calls `POST /api/chip-callback`, and the guest is sent back to `/booking/status?id=...`.
3. Both of those ask CHIP's API directly whether the purchase is paid (`settleBooking` in `app/lib/bookings.ts`). The first one to see `paid` marks the booking paid (`payment_status = 'paid'` means the deposit is paid and the dates are secured), then:
   - adds an all-day `BOOKED - <name>` event to Google Calendar,
   - sends you a Telegram message,
   - issues the booking's invoice (`INV-2026-0001`) and a receipt for the deposit (`RCP-2026-0001`),
   - emails the guest a confirmation with both documents shown in the email and attached as PDFs, the balance due, and a link to their booking page (you on bcc).
4. Availability ignores lapsed holds. An overlapping checkout, status check or the daily reminder job settles them with CHIP. While a bank is processing payment, the database keeps the nights reserved pending verification.
5. **Check-in morning, 8am Malaysia time** (`/api/cron/checkin-reminders`, scheduled in `vercel.json`): the guest is emailed a link to pay the balance, and you get a Telegram list of today's check-ins showing who has paid.
6. On the guest's booking page, a **Bayar Baki** button works from check-in day until check-out day. `POST /api/pay-balance` creates a CHIP purchase for the balance. When it is paid (`settleBalance`), `balance_status` becomes `paid`, the calendar event is marked `- FULL PAID`, you get a Telegram message that the guest can collect the keys, and the guest is emailed the final receipt (shown and attached as a PDF, you on bcc). The guest's page then shows **Bayaran Penuh Diterima**.

## Temporary holds

For an existing database, run **supabase/migration-holds.sql** in Supabase SQL Editor **before deploying**. New installations include it in the full schema. Existing deadlines stay unchanged. Set CRON_SECRET in Vercel for daily cleanup.

- app/lib/hold.ts sets the deposit deadline. Check-out day can be another guest's arrival day.
- The same browser can resume its latest hold from the homepage or booking page using a short-lived HTTP-only cookie. The status link also works. Closing CHIP leaves the hold active. Explicit cancellation checks CHIP before freeing the dates.
- One active checkout per email or phone. Each contact may start three checkouts per rolling hour. On Vercel, a hashed proxy-provided address limits each network address to ten per hour. Cancelled checkouts still count. These limits apply to created holds.
- A transparent Google Calendar HOLD shows the deadline in Malaysia time. Check the website before accepting a manual booking. Expired labels can remain until reconciliation. Mark manual reservations BOOKED or TEMPAHAN. If a conflict is detected when payment arrives, review the refund alert in Telegram and refund through CHIP.
- The morning job checks up to 25 lapsed pending bookings. If CHIP or Calendar cannot verify a payment, retry via the booking status page. Run supabase/test-holds.sql only in an empty test database.

## Invoices and receipts

Every stay gets one invoice, numbered when the deposit is paid, and every payment gets a receipt: `INV-2026-0001`, `RCP-2026-0001`, and so on. Numbers run in order with no gaps and restart at 0001 each year (Malaysia time). They are issued by the `issue_receipt` database function, which never gives the same payment two numbers.

- **Business details** printed on them (registered name, SSM number, address, phone) are in `app/lib/business.ts`. Change them there if the SSM registration or phone number changes. Renew the SSM registration each year before it expires.
- **Printable page:** `/booking/receipt?id=<booking id>&no=<number>`, with Print and Download PDF buttons. The guest's booking page lists all their documents. As with the booking page, the booking id in the link is what gives access.
- **PDF:** `/api/receipt-pdf?id=<booking id>&no=<number>` (made with `@react-pdf/renderer`).
- **If a receipt or its email fails** when a payment is confirmed, the guest still gets a plain confirmation, your Telegram message says so, and the morning job (`/api/cron/checkin-reminders`) issues and emails it the next day. It retries for 7 days.
- CHIP's own payment receipt is turned off (`send_receipt: false`), so guests get only these.
- The documents are receipts for the guest, not LHDN e-Invoices.

Supabase is the source of truth for online bookings. Google Calendar mirrors them and is where you block dates by hand: any event whose title contains `BOOKED` or `TEMPAHAN` blocks those nights.

## Environment variables

Add these to `.env.local` and to the Vercel project settings.

| Variable | Where to get it |
|---|---|
| `NEXT_PUBLIC_BASE_URL` | Your site URL, e.g. `https://example.com` (no trailing slash). Must be `https://` in production or CHIP will not be given a callback. |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API (already set) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase > Project Settings > API keys > `service_role` / secret key. **Server only, never prefix with `NEXT_PUBLIC_`.** |
| `CHIP_SECRET_KEY` | CHIP merchant portal > Developers > API keys. Use the test key first. |
| `CHIP_BRAND_ID` | CHIP merchant portal > Developers > Brands |
| `GOOGLE_CLIENT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_CALENDAR_ID` | Already set (see `GOOGLE_CALENDAR_SETUP.md`) |
| `TELEGRAM_BOT_TOKEN` | Message `@BotFather` on Telegram, send `/newbot` |
| `TELEGRAM_CHAT_ID` | Send your new bot any message, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy `message.chat.id` |
| `RESEND_API_KEY` | resend.com > API Keys |
| `EMAIL_FROM` | e.g. `Tuah Suci Homestay <tempahan@yourdomain.com>`. The domain must be verified in Resend. |
| `OWNER_EMAIL` | Optional. Gets a bcc of every guest confirmation and receipt email. |
| `CRON_SECRET` | Any long random string (e.g. from a password generator). Vercel sends it to the check-in reminder job; without it the job refuses to run. Set it in Vercel only. |

`NEXT_PUBLIC_SUPABASE_ANON_KEY` is not used and can be removed.

Telegram and email are each skipped if their variables are missing; the booking is still confirmed.

## One-time steps

1. **Database:** on a new Supabase project, run `supabase/supabase-schema.sql` in the SQL Editor. If the `bookings` table already exists from before the deposit change, run `supabase/migration-deposit.sql` instead (existing bookings are marked fully paid). Row Level Security is on with no policies, so the public key cannot read or edit bookings.
   **Receipts:** if the database existed before invoices and receipts were added, run `supabase/migration-receipts.sql` once, **before deploying** the code that uses it. It gives bookings already paid their invoice and receipt numbers, in the order they were paid, without emailing anyone. It is safe to run again.
2. **Google Calendar:** in Google Calendar > Settings > your homestay calendar > "Share with specific people", change the service account (`GOOGLE_CLIENT_EMAIL`) to **Make changes to events**. With read-only access the booking is still confirmed, but the Telegram message will warn that the calendar was not updated.
3. **CHIP:** test with the test secret key first, then switch `CHIP_SECRET_KEY` to the live key.

## Testing locally

CHIP cannot call `localhost`, so no callback is sent in local development. After paying on the test checkout you are returned to the status page, which confirms the payment itself and triggers the same calendar entry and notifications. The same applies to the balance payment.

To test the balance without waiting for check-in day, book a stay that starts today. To run the reminder job locally, set `CRON_SECRET` in `.env.local` and call it with that secret:

```
curl -H "Authorization: Bearer <CRON_SECRET>" http://localhost:3000/api/cron/checkin-reminders
```

## Things you handle by hand

- **A guest who has not paid the balance:** do not hand over the keys. The morning Telegram list shows their phone number. After check-out day the online button closes and their page asks them to contact you on WhatsApp.
- **`refund_needed` bookings:** if a payment lands after the hold ended and someone else has taken the dates, you get a Telegram alert and the booking is marked `refund_needed`. Refund it from the CHIP portal.
- **Cancellations** are not automated. The deposit is non-refundable (the booking page says so), so normally there is nothing to refund. To free the dates, set the booking's `payment_status` to `expired` in Supabase, and delete the calendar event.
