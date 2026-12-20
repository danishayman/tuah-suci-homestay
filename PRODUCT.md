# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Guests booking a whole house in rural Kedah. All four groups are confirmed as regular bookers:

- Families balik kampung, visiting relatives for raya, school holidays, or a nearby kenduri or wedding.
- Friends and group trips wanting a pool house with BBQ for a weekend.
- Travellers to Alor Setar: attractions, the airport, Hospital Sultanah Bahiyah.
- Event guests renting the whole house for a small majlis or gathering.

Most arrive from social media (Facebook, Instagram, TikTok) and WhatsApp shares, so the phone is the main screen.

## Product Purpose

The website for Tuah Suci Homestay in Pokok Sena, Kedah. It shows the house, lets guests check free dates, and takes the booking and deposit online. Success means a visitor finds their way around easily and wants to book, and the booking itself feels smooth.

## Positioning

A newly built, single-storey kampung house with its own private pool, set among padi fields near Alor Setar, rented whole to one group. Guests can see live availability and book with a small deposit online, without waiting on a chat reply.

## Operating Context

- Booking flow at `/booking`: pick dates on a live calendar, enter guest details, pay the deposit through CHIP. Guests track and pay the balance at `/booking/status`.
- Availability comes from Google Calendar plus Supabase bookings. The owner gets Telegram notices; guests get confirmation emails and check-in reminders.
- WhatsApp (+6017-524 0056) stays as backup contact.

## Capabilities and Constraints

- Price: RM350 per night.
- Deposit: RM50 for 1 to 3 nights, plus RM50 for each night after the third. Non-refundable and deducted from the total. Balance is paid online from check-in day to check-out day.
- Check-in 3.00 pm, check-out 12.00 noon.
- 3 bedrooms, 2 bathrooms, up to 12 guests. All bedrooms have air-conditioning.
- Facilities: private pool, full kitchen with fridge, BBQ area, outdoor lounge area, TV, parking, padi field views. Photos also exist for wifi, dusun (orchard) and ATV.
- Stack: Next.js, Tailwind CSS 4, Supabase, CHIP, deployed on Vercel.

## Brand Commitments

- Name: Tuah Suci Homestay, Kedah Darul Aman.
- Voice: relaxed, everyday Malay (santai, not formal or baku); mixing in English is fine.
- Booking priority: online booking first ("Tempah Sekarang"), WhatsApp as the smaller backup.
- Social accounts: Facebook, Instagram @tuahsucihomestay, TikTok @tuahsucihomestay.

## Evidence on Hand

- Photos: the house exterior (`public/hero-image.jpg`, mobile crop `public/hero-img-mobile.jpg`), 8 gallery photos (`public/gallery/`), facility photos (`public/facilities/`), and 9 nearby attraction photos (`public/attractions/`).
- Nearby attractions with drive times (in `app/components/NearbyAttractions.tsx`).
- FAQ answers (in `app/components/Faq.tsx`).
- No guest reviews, ratings or testimonials on hand. Do not invent them.

## Product Principles

1. Booking is never more than one tap away, on any screen.
2. Show the real house: real photos, the real price, real free dates.
3. Talk to guests the way a friendly kampung host would.
4. Phone first: most visitors come from social media on their phones.
