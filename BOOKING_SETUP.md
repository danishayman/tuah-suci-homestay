# Booking, payment and notification setup

## How it works

1. The guest picks dates on `/booking`. `POST /api/create-booking` checks Supabase and Google Calendar, saves a `pending` booking that holds the dates for 30 minutes, and creates a CHIP purchase that stops accepting payment when the hold ends.
2. The guest pays on CHIP's page. CHIP calls `POST /api/chip-callback`, and the guest is sent back to `/booking/status?id=...`.
3. Both of those ask CHIP's API directly whether the purchase is paid (`settleBooking` in `app/lib/bookings.ts`). The first one to see `paid` marks the booking paid, then:
   - adds an all-day `TEMPAHAN - <name>` event to Google Calendar,
   - sends you a Telegram message,
   - emails the guest a confirmation (you on bcc).
4. Unpaid holds are released the next time someone asks for overlapping dates, or when the guest's status page is opened after the hold ends.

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
| `OWNER_EMAIL` | Optional. Gets a bcc of every guest confirmation. |

`NEXT_PUBLIC_SUPABASE_ANON_KEY` is not used and can be removed.

Telegram and email are each skipped if their variables are missing; the booking is still confirmed.

## One-time steps

1. **Database:** on a new Supabase project, run `supabase/supabase-schema.sql` in the SQL Editor. Row Level Security is on with no policies, so the public key cannot read or edit bookings.
2. **Google Calendar:** in Google Calendar > Settings > your homestay calendar > "Share with specific people", change the service account (`GOOGLE_CLIENT_EMAIL`) to **Make changes to events**. With read-only access the booking is still confirmed, but the Telegram message will warn that the calendar was not updated.
3. **CHIP:** test with the test secret key first, then switch `CHIP_SECRET_KEY` to the live key.

## Testing locally

CHIP cannot call `localhost`, so no callback is sent in local development. After paying on the test checkout you are returned to the status page, which confirms the payment itself and triggers the same calendar entry and notifications.

## Things you handle by hand

- **`refund_needed` bookings:** if a payment lands after the hold ended and someone else has taken the dates, you get a Telegram alert and the booking is marked `refund_needed`. Refund it from the CHIP portal.
- **Cancellations and refunds** are not automated: refund in CHIP, set the booking's `payment_status` to `expired` in Supabase, and delete the calendar event.
