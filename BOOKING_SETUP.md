# Booking, payment and notification setup

## WhatsApp-only mode

Online booking is off by default. In this mode, guests can browse the site and use WhatsApp to request a booking. Checkout, online balance payments, and public availability checks are paused. Existing guests can still open their booking details and receipts, and CHIP callbacks can still reconcile purchases already in progress.

Once CHIP has activated the production account:

1. Confirm the production CHIP credentials and booking setup below.
2. Set `NEXT_PUBLIC_ONLINE_BOOKING_ENABLED=true` for Production in the Vercel project's environment variables.
3. Redeploy Production to apply the setting. The booking calendar, checkout and balance payments return together.

To pause online booking again, remove the variable or set it to `false`, then redeploy. For local development, set it in `.env.local` and restart the dev server.

## How it works

Guests pay in two parts, both online through CHIP:

- **Deposit, when booking.** RM50 for 1-3 nights, plus RM50 for each night after the third (4 nights RM100, 5 nights RM150, 7 nights RM250). Non-refundable, and deducted from the total. Paying it confirms the booking. The rule is `depositFor()` in `app/lib/pricing.ts`.
- **Balance (total minus deposit), any time after the deposit until check-out day.** Paying early is optional; most guests pay on check-in day. Keys are handed over once it is paid.

1. The guest picks dates on `/booking`. `POST /api/create-booking` checks Supabase and Google Calendar, saves a `pending` booking that holds the dates for 15 minutes, and creates a CHIP purchase for the **deposit** that stops accepting payment when the hold ends.
2. The guest pays on CHIP's page. CHIP calls `POST /api/chip-callback` and redirects the guest to `/booking/status?id=...`. The browser that started checkout has an HTTP-only cookie that authorizes access to that booking.
3. Both of those ask CHIP's API directly whether the purchase is paid (`settleBooking` in `app/lib/bookings.ts`). The first one to see `paid` marks the booking paid (`payment_status = 'paid'` means the deposit is paid and the dates are secured), then:
   - adds an all-day `BOOKED - <name>` event to Google Calendar,
   - sends you a Telegram message,
   - issues the booking's invoice (`INV-2026-0001`) and a receipt for the deposit (`RCP-2026-0001`),
   - emails a booking link and PDFs to guests who provide an email address. Guests can also view and download the documents in the browser they used for checkout.
4. Availability ignores lapsed holds. An overlapping checkout, status check or the daily reminder job settles them with CHIP. While a bank is processing payment, the database keeps the nights reserved pending verification.
5. **Check-in morning, 8am Malaysia time** (`/api/cron/checkin-reminders`, scheduled in `vercel.json`): guests who supplied an email address get a link to pay the balance. Telegram still lists all check-ins and their payment status.
6. The **Bayar Baki** button is available after the deposit settles and through check-out day. After CHIP confirms the balance, the booking displays **Bayaran Penuh Diterima**, the calendar displays **FULL PAID**, and the final receipt is available online and by email when supplied. The owner can send a WhatsApp reminder from Telegram.

## Admin page

`https://admin.tuahsucihomestay.com` shows bookings, closes dates and changes prices. It is part of this project: `proxy.ts` sends that address to the pages in `app/admin`, and the main site answers 404 for them.

**Set up once, in this order:**

1. Run [migration-admin.sql](supabase/migration-admin.sql) in the Supabase SQL Editor. Do this **before deploying**: checkout now reads its prices from the database. It keeps the RM350 rate and does not change existing bookings.
2. In Vercel, set `ADMIN_EMAILS` for Production to the people who may log in, separated by commas. Login codes are sent with the existing `RESEND_API_KEY` and `EMAIL_FROM`.
3. Deploy, then add `admin.tuahsucihomestay.com` under the Vercel project's **Settings > Domains**.

**Good to know:**

- Login codes last 10 minutes and work once, in the browser that asked for them. A login lasts 30 days. Remove an email from `ADMIN_EMAILS` and redeploy to lock that person out.
- Closing dates adds a `BOOKED - ...` event to Google Calendar. Blocking dates directly in Google Calendar still works. To turn a hand-made entry into a booking, open it on the Calendar page and choose **Add guest details**.
- Cash and transfer payments get the same numbered invoice and receipts as online ones, and cannot be undone on the admin page. The first payment can be any amount; the second settles the whole balance.
- Recording a payment, changing a price or cancelling first closes the guest's open CHIP payment page, so they cannot pay twice.
- Cancelling never sends money. Refund in the CHIP portal or by hand.
- Price changes apply to new bookings only. The deposit rule is still `depositFor()` in `app/lib/pricing.ts`.
- Every change is listed under **Activity** with the email of the person who made it.
- Locally, open `http://admin.localhost:3000` and set `ADMIN_EMAILS` in `.env.local`.

## Booking security update

Apply or rerun [migration-booking-security.sql](supabase/migration-booking-security.sql) on existing databases before deploying. The new schema already includes it. Booking cookies use `BOOKING_ACCESS_SECRET` when configured and otherwise use a separate signing key derived from `SUPABASE_SERVICE_ROLE_KEY`. Keep the active signing configuration stable across instances. If you use custom request logging, redact `Cookie` and `Set-Cookie`.

The UUID in booking and receipt URLs is a public reference. The browser that started checkout can open the booking and download documents using its HTTP-only cookie. The cookie lasts through 30 days after checkout, with a 365-day maximum per issuance. Guests who switch browsers or clear cookies can contact the owner through WhatsApp. Guests who provided email can open their PDF attachments on any device.

To revoke all guest access to one booking from the Supabase SQL Editor, use its booking UUID:

```sql
UPDATE public.bookings
SET access_version = access_version + 1
WHERE id = '00000000-0000-0000-0000-000000000000'
RETURNING id;
```

This revokes every existing guest session for that booking. Use the booking reference to help the guest if they need a receipt after revocation.

The booking form keeps the full digits-only IC number. Guest email is optional. For bookings without email, the app uses the merchant support address in CHIP's email field and still disables CHIP receipt emails.

## Temporary holds

For an existing database, run **supabase/migration-holds.sql** in Supabase SQL Editor **before deploying**. New installations include it in the full schema. Existing deadlines stay unchanged. Set CRON_SECRET in Vercel for daily cleanup.

- app/lib/hold.ts sets the deposit deadline. Check-out day can be another guest's arrival day.
- The same browser can resume its latest hold from the homepage or booking page using a short-lived HTTP-only cookie. The status link also works. Closing CHIP leaves the hold active. Explicit cancellation checks CHIP before freeing the dates.
- The database allows one active checkout per email or phone and three created holds per contact per rolling hour. A separate request counter runs before calendar and payment work, counts failed checkout attempts after their holds are deleted, and enforces both a global cap and a per-network cap when Vercel supplies the client address. The daily job removes old counters.
- A transparent Google Calendar HOLD shows the deadline in Malaysia time. Check the website before accepting a manual booking. Expired labels can remain until reconciliation. Mark manual reservations BOOKED or TEMPAHAN. If a conflict is detected when payment arrives, review the refund alert in Telegram and refund through CHIP.
- The morning job checks up to 25 lapsed pending bookings. If CHIP or Calendar cannot verify a payment, retry via the booking status page. Run supabase/test-holds.sql only in an empty test database.

## Invoices and receipts

Every stay gets one invoice, numbered when the deposit is paid, and every payment gets a receipt: `INV-2026-0001`, `RCP-2026-0001`, and so on. Numbers run in order with no gaps and restart at 0001 each year (Malaysia time). They are issued by the `issue_receipt` database function, which never gives the same payment two numbers.

- **Business details** printed on them (registered name, SSM number, address, phone) are in `app/lib/business.ts`. Change them there if the SSM registration or phone number changes. Renew the SSM registration each year before it expires.
- **Printable page** with Print and Download PDF buttons uses `/booking/receipt?id=<booking reference>&no=<number>` in the checkout browser.
- **PDF** uses `/api/receipt-pdf?id=<booking reference>&no=<number>` and requires the browser's authorized booking cookie.
- **If a receipt or its email fails** when a payment is confirmed, the guest still gets a plain confirmation, your Telegram message says so, and the morning job (`/api/cron/checkin-reminders`) issues and emails it the next day. It retries for 7 days.
- CHIP's own payment receipt is turned off (`send_receipt: false`), so guests get only these.
- The documents are receipts for the guest, not LHDN e-Invoices.

Supabase is the source of truth for online bookings. Google Calendar mirrors them and is where you block dates by hand: any event whose title contains `BOOKED` or `TEMPAHAN` blocks those nights.

## Environment variables

Add these to `.env.local` and to the Vercel project settings.

| Variable | Where to get it |
|---|---|
| `NEXT_PUBLIC_BASE_URL` | Use `https://tuahsucihomestay.com` in production and `http://localhost:3000` locally. This controls payment callbacks, redirects and document links. |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API (already set) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase > Project Settings > API keys > `service_role` / secret key. **Server only, never prefix with `NEXT_PUBLIC_`.** |
| `BOOKING_ACCESS_SECRET` | Optional dedicated signing secret. Generate 32 random bytes as hex with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Set it server-side. Changing the active signing key invalidates existing guest browser sessions. |
| `CHIP_SECRET_KEY` | CHIP merchant portal > Developers > API keys. Use the test key first. |
| `CHIP_BRAND_ID` | CHIP merchant portal > Developers > Brands |
| `GOOGLE_CLIENT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_CALENDAR_ID` | Already set (see `GOOGLE_CALENDAR_SETUP.md`) |
| `TELEGRAM_BOT_TOKEN` | Message `@BotFather` on Telegram, send `/newbot` |
| `TELEGRAM_CHAT_ID` | Send your new bot any message, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy `message.chat.id` |
| `RESEND_API_KEY` | resend.com > API Keys |
| `EMAIL_FROM` | `Tuah Suci Homestay <booking@tuahsucihomestay.com>` after verifying the domain in Resend. |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Optional override for the public contact and Reply-To address for guest email. Defaults to `support@tuahsucihomestay.com`. |
| `OWNER_EMAIL` | Optional separate copy of the payment documents, without the guest access link. Keep this server-side. |
| `ADMIN_EMAILS` | Emails allowed to log in to the admin page, separated by commas. Server only. |
| `CRON_SECRET` | Any long random string (e.g. from a password generator). Vercel sends it to the check-in reminder job; without it the job refuses to run. Set it in Vercel only. |

`NEXT_PUBLIC_SUPABASE_ANON_KEY` is not used and can be removed.

Telegram and email are each skipped if their variables are missing; the booking is still confirmed.

## Domain email and CHIP brand

1. **Incoming mail.** Add `tuahsucihomestay.com` on the free [ImprovMX](https://improvmx.com/) plan and verify the owner's Gmail address. Forward only `support`, `booking` and `admin` to that account. Disable any default catch-all. The admin alias receives private booking copies, so keep inbox access limited to the owner.
2. **DNS.** In [Vercel Domains](https://vercel.com/docs/domains/managing-dns-records), open the domain's DNS Records. Use the [ImprovMX MX records](https://improvmx.com/guides/mx-records/) at the domain root (blank Name in Vercel). Set priority 10 for `mx1.improvmx.com` and 20 for `mx2.improvmx.com`. Check for existing root MX records before changing mail routing. ImprovMX also verifies a root TXT record of `v=spf1 include:spf.improvmx.com ~all`. If another sender already uses SPF at the root, merge the authorization into one SPF record. Keep website records, DMARC, Resend DKIM and the `send` subdomain intact. Leave receiving in Resend off for this domain. Verify forwarding in ImprovMX and sending in [Resend](https://resend.com/domains).
3. **Personal replies.** Create a dedicated Resend sending-only API key restricted to this domain. In [Gmail settings](https://mail.google.com/mail/u/0/#settings/accounts), check that the owner account is selected. Under Send mail as, add `Tuah Suci Homestay <support@tuahsucihomestay.com>` as an alias. Use `smtp.resend.com`, port 587, TLS, username `resend` and enter the new key directly as the SMTP password. Complete verification in Gmail. Repeat for booking and admin only if sending manually from those addresses. Select reply from the same address and check From before sending. Keep the website API key separate. [Resend's setup guide](https://resend.com/guides/email/custom-domain-email-without-mailbox)
4. **Test before switching.** Send from another inbox to each alias and reply as support. Confirm the sender and reply destination in the other inbox. After delivery works, apply the four URL and email values above in Vercel Production and redeploy. Use test payments and a controlled guest inbox to check confirmations, owner copies, guest replies and receipt links. Manual replies and automated sends share the Resend quota.
5. **CHIP.** Review the business terms and privacy notice before launch. After deployment, open each URL from a signed-out browser before saving in CHIP.

| CHIP brand field | Value |
|---|---|
| Brand name | TUAH SUCI ENTERPRISE |
| Website | https://tuahsucihomestay.com |
| Refund Policy | https://tuahsucihomestay.com/refund-policy |
| Privacy Policy | https://tuahsucihomestay.com/privacy-policy |
| Shipping Policy | https://tuahsucihomestay.com/shipping-policy |
| Customer Service Phone | +60 17-524 0056 |
| Customer Service Email | support@tuahsucihomestay.com |

## One-time steps

1. **Database:** on a new Supabase project, run `supabase/supabase-schema.sql` in the SQL Editor. If the `bookings` table already exists from before the deposit change, run `supabase/migration-deposit.sql` instead (existing bookings are marked fully paid). Row Level Security is on with no policies, so the public key cannot read or edit bookings.
   **Receipts:** if the database existed before invoices and receipts were added, run `supabase/migration-receipts.sql` once, **before deploying** the code that uses it. It gives bookings already paid their invoice and receipt numbers, in the order they were paid, without emailing anyone. It is safe to run again.
2. **Google Calendar:** in Google Calendar > Settings > your homestay calendar > "Share with specific people", change the service account (`GOOGLE_CLIENT_EMAIL`) to **Make changes to events**. With read-only access the booking is still confirmed, but the Telegram message will warn that the calendar was not updated.
3. **CHIP:** finish or cancel existing test checkouts in CHIP before switching keys. For confirmed test stays, set `payment_status` to `cancelled` and remove their date blocks from Google Calendar. Keep their payment records and receipts. Verify the live key and Brand ID in Vercel Production, then redeploy. Keep Preview and local development on the test key.

## Google Sheets tracking

Use a private Google Sheet to view website bookings, recorded deposits and balances, and invoice and receipt numbers. The **Summary**, **Bookings**, and **Payments** tabs refresh every five minutes while the sheet is closed. The first run imports historical rows. The app remains the system of record. The report includes guest names and omits contact details, IC numbers and checkout links. Calendar-only stays and payments recorded outside the app are outside this report. Gross receipts include money received on cancelled or refund-needed bookings and are before fees or refunds.

On existing databases, apply `ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;` in Supabase before deploying the report that uses this field. Set `is_test` to `true` for individually verified test bookings to omit them and their payments from the sheet while retaining their booking and receipt history.

1. Generate a dedicated random secret, for example with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Set `BOOKING_REPORT_SECRET` in Vercel Production and deploy this version of the app.
2. Open the tracker in Google Sheets. If you're setting up a new tracker, create a private blank sheet. Set **Share → General access** to **Restricted** before importing any records. Open **Extensions → Apps Script** and copy in [scripts/google-sheets-sync.gs](scripts/google-sheets-sync.gs). Under **Services → Add a service**, add **Google Sheets API**.
3. In Apps Script **Project Settings → Script properties**, add `BOOKING_REPORT_URL` with the value `https://tuahsucihomestay.com/api/reports/google-sheets`. Add `BOOKING_REPORT_SECRET` with the same value you set in Vercel.
4. Run `installBookingSync` once from the Apps Script editor and approve the requested Google permissions. It fills the three tabs and installs the five-minute trigger. Check **Summary → Last synced (MYT)** to confirm the first refresh. You can also run `syncBookingReport` for an immediate refresh.

Keep sharing restricted and give other people Viewer access if needed. Editors of the spreadsheet can access the bound script and its properties. The three synced tabs are managed by the script, so put personal notes in a separate tab. To pause updates, delete the `syncBookingReport` trigger in Apps Script. To revoke access, rotate or remove the Vercel report secret and redeploy.

## Testing locally

CHIP cannot call `localhost`, so no callback is sent in local development. After paying on the test checkout you are returned to the status page, which confirms the payment itself and triggers the same calendar entry and notifications. The same applies to the balance payment.

To test the balance, pay the deposit and then use the Bayar Baki button on the booking page straight away. To run the reminder job locally, set `CRON_SECRET` in `.env.local` and call it with that secret:

```
curl -H "Authorization: Bearer <CRON_SECRET>" http://localhost:3000/api/cron/checkin-reminders
```

## Things you handle by hand

- **A guest who has not paid the balance:** do not hand over the keys. The morning Telegram list shows their phone number. After check-out day the online button closes and their page asks them to contact you on WhatsApp.
- **`refund_needed` bookings:** if a payment lands after the hold ended and someone else has taken the dates, you get a Telegram alert and the booking is marked `refund_needed`. Refund it from the CHIP portal, then mark it as refunded on the admin page.
- **Confirmed-stay cancellations** are handled by the host. Use **Cancel booking** on the admin page, which closes the balance checkout, frees the dates and keeps the payment records. Apply the refund policy to any amounts already paid.
