---
name: Tuah Suci Homestay
description: A holiday-rental listing in the house's own colours, with free nights visible before any calendar opens.
colors:
  ink: "#22292E"
  ink-muted: "#55626A"
  ink-faint: "#646F76"
  brand: "#2F6F80"
  brand-deep: "#24586A"
  gold: "#DDA853"
  gold-hover: "#C9953F"
  wall: "#E6F1F4"
  cream: "#F2F7F8"
  line: "#D7E4E8"
  field: "#7F909B"
  on-dark-muted: "#C7D3D8"
  page: "#FFFFFF"
  night-booked: "#E9EDEF"
  booked: "#9B2C2C"
  success: "#2D6A4F"
  warning: "#8C5A0F"
  danger: "#9E3A33"
typography:
  display:
    fontFamily: "Playfair Display, Georgia, serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1.12
  headline:
    fontFamily: "Playfair Display, Georgia, serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.2
  price:
    fontFamily: "Playfair Display, Georgia, serif"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: 1.1
  title:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 800
    lineHeight: 1.3
  body:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.625
  label:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1.4
  action:
    fontFamily: "Montserrat, Arial, sans-serif"
    fontSize: "17px"
    fontWeight: 800
    lineHeight: 1.2
rounded:
  swatch: "3px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  chip-gap: "8px"
  gutter: "16px"
  gutter-sm: "24px"
  section: "36px"
  column-gap: "56px"
  sidebar: "380px"
  container: "72rem"
components:
  button-book:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.ink}"
    typography: "{typography.action}"
    rounded: "{rounded.lg}"
    padding: "16px 24px"
  button-book-hover:
    backgroundColor: "{colors.gold-hover}"
    textColor: "{colors.ink}"
  button-outline:
    backgroundColor: "{colors.page}"
    textColor: "{colors.brand}"
    rounded: "{rounded.lg}"
    padding: "16px 24px"
  button-outline-hover:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.page}"
  link-whatsapp:
    textColor: "{colors.brand}"
    rounded: "{rounded.full}"
    padding: "10px 12px"
  chip-fact:
    backgroundColor: "{colors.wall}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "6px 12px"
  night-free:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
  night-booked:
    backgroundColor: "{colors.night-booked}"
    textColor: "{colors.ink-faint}"
    rounded: "{rounded.md}"
  night-chosen:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.page}"
    rounded: "{rounded.md}"
  card-booking:
    backgroundColor: "{colors.page}"
    rounded: "{rounded.xl}"
    padding: "20px"
  input-field:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
---

# Design System: Tuah Suci Homestay

## Overview

**Creative North Star: "The House in Its Own Colours"**

The site is a holiday-rental listing that guests already know how to read: photo mosaic on top, facts and booking box beside each other, then the details in order. What makes it this house rather than any listing is the palette and one material. Ink is the dark grey of the house trim, brand is the blue-teal of the walls, the pale wall tint fills chips, and the black-and-white checker strip comes from the porch tiles. Gold is kept for one thing: the booking action.

Density is calm and phone-first. Content sits on a white ground, separated by hairlines rather than boxes; the only lifted surfaces are the booking box, the task cards on `/booking`, and the fixed bottom bar on phones. Playfair Display carries the name, headings and prices; Montserrat carries everything else. The full-screen hero photo with a dark overlay and a centred serif title is rejected.

Copy is santai Malay with an English mix ("Check tarikh kosong", "Deposit RM50 je"). The proof is real photos, the real price and live free nights. There are no reviews or ratings, so none may be shown, and no wifi claim is made.

**Key Characteristics:**
- White ground, ink text, blue-teal brand, one gold action.
- Checker strip at joins; hairline `border-t` between content sections.
- Shared night language between the homepage strip and the booking calendar.
- Soft, ink-tinted offset shadows on the few lifted surfaces; everything else flat.
- 8 to 16px radii, full pills for chips.

## Colors

A cool, low-chroma house palette (trim grey, wall teal, wall tint) with a single warm gold reserved for booking.

### Primary
- **Wall Teal** (brand): links, icons, the WhatsApp channel, focus outlines, `accent-color`, the chosen-night fill, the booking calendar month bar, completed step circles. Also `theme-color`.
- **Deep Wall Teal** (brand-deep): hover and pressed state of filled brand buttons; drive-time text on wall chips.

### Secondary
- **Booking Gold** (gold), with **Gold Pressed** (gold-hover) on hover: the booking action only. Text on gold is always ink (6.9:1); white on gold fails (2.1:1).

### Neutral
- **House Trim Ink** (ink): primary text, the footer ground, the check-out day in the booking calendar, the today dot.
- **Trim Muted** (ink-muted): secondary text, meta lines, nav links.
- **Trim Faint** (ink-faint): past dates, booked-night numerals, inactive step labels.
- **Page White** (page): the homepage ground, cards, header, bottom bar.
- **Wall Tint** (wall): fact chips, the closing-call band, image placeholders, quiet hover fills.
- **Pale Wall** (cream): page ground of `/booking` and `/booking/status`; inset info panels.
- **Hairline** (line): section dividers, card borders, free-night borders.
- **Field Grey** (field): input borders and the free-night legend swatch (3.3:1 on white).
- **On-Ink Muted** (on-dark-muted): secondary text and links on the ink footer.
- **Booked Grey** (night-booked): booked nights in the strip and calendar.

### Status
- **Success / Warning / Danger** (success, warning, danger): status card headers on `/booking/status` and input error borders. White text on each is at least 5.9:1. **Booked Red** (booked) is the ring on a chosen night that turns out to be taken.

### Named Rules
**The One Gold Rule.** Gold fills only the booking action: Tempah Sekarang (header, booking box, bottom bar, closing call), Seterusnya on `/booking`, and the pay-deposit and pay-balance buttons on `/booking/status`. Nothing else is gold, the footer included.

**The Backup Is Blue Rule.** WhatsApp is the backup channel and is drawn in brand blue-teal (text link, outline button, or a brand-filled button on status pages), never in WhatsApp green.

**The White Front, Pale Task Rule.** The homepage ground is white. `/booking` and `/booking/status` deliberately use Pale Wall as their page ground so white step cards separate from it. This is an intentional exception, not drift.

## Typography

**Display Font:** Playfair Display 600 to 800 (with Georgia, serif)
**Body Font:** Montserrat 400 to 800 (with Arial, sans-serif)

**Character:** A high-contrast serif for the house's name, headings and prices against a sturdy geometric sans for everything a guest reads or taps.

### Hierarchy
- **Display** (Playfair 800, 28px on phones to 36px, line-height 1.12, balanced): the listing H1 and the closing-call heading. Booking step H1s use the same face at 30 to 36px.
- **Headline** (Playfair 800, 24px to 28px): section headings (Apa yang ada, Info penting, Lokasi, Dekat dengan, Soalan lazim).
- **Price** (Playfair 800, 26px; 18px in the bottom bar): the nightly price and totals.
- **Title** (Montserrat 800, 16px): card headings such as "Check tarikh kosong"; FAQ questions at 700.
- **Body** (Montserrat 400 to 500, 15 to 15.5px, line-height 1.625, max about 62ch): descriptions, answers, stay info.
- **Label** (Montserrat 600 to 700, 12 to 14px): chips, meta lines, legends, nav. Strip weekday abbreviations are 10px bold uppercase as a calendar convention only.
- **Action** (Montserrat 800, 15 to 17px): the gold booking button.

### Named Rules
**The Serif Speaks for the House Rule.** Playfair is used for the name, headings, and money. Labels, buttons, and running text stay in Montserrat.

## Layout

One centred container (max 72rem) with 16px gutters on phones and 24px from `sm`. On desktop the homepage is a two-column grid: content left, a 380px booking column right with a 56px gap, the booking box sticky 96px from the top. On phones the order is photos, title and chips, booking box, then the rest, with a fixed white bottom bar (price, WhatsApp, gold Tempah Sekarang) that clears the safe-area inset.

Content sections share one rhythm: a hairline top border and 36px vertical padding. The photo mosaic runs full bleed on phones (cover plus two tiles) and becomes a rounded 4-column, 2-row mosaic from `md`. Facility photos scroll horizontally with snap. Booking pages use a narrower 56rem container.

**The Checker Marks Joins Rule.** The porch-tile strip (10px black-and-white checker) appears only at joins: under the photo mosaic, on top of the footer, under the `/booking` header, and under the status card header. Content sections are separated by a hairline, never the strip.

## Elevation & Depth

Mostly flat with tonal layering (white on Pale Wall, Wall Tint bands). A small set of soft, downward, ink-tinted shadows with negative spread lifts only the surfaces a guest acts on.

### Shadow Vocabulary
- **Booking lift** (`0 14px 40px -24px rgba(34,41,46,0.45)`): the homepage booking box.
- **Task card** (`0 14px 40px -28px rgba(34,41,46,0.5)`): step cards on `/booking`.
- **Status card** (`0 18px 50px -30px rgba(34,41,46,0.55)`): the status page card.
- **Gold glow** (`0 8px 18px -10px rgba(134,96,28,0.8)`): under the gold button in the booking box and booking steps.
- **Bottom bar** (`0 -10px 30px -20px rgba(34,41,46,0.5)`): the fixed phone bar.
- **Photo button** (`0 4px 14px -6px rgba(0,0,0,0.45)`): "Tengok semua gambar" over the cover photo.

### Named Rules
**The Lift Means Action Rule.** Only surfaces that take a booking step get a shadow. Content sections stay flat on white.

## Shapes

Gently rounded throughout. Buttons and night cells are 8px; the large gold action, info buttons, and thumbnails 12px; the booking box, map, mosaic and task cards 16px; fact chips, icon buttons and the WhatsApp header link are full pills. Borders are hairline (1px line) on containers and 1.5px on interactive outlines (free nights, outline buttons, the bottom-bar WhatsApp tile). Icons are one stroked set on a 24px grid, 1.8 stroke, round caps; WhatsApp keeps its own filled mark.

## Components

### Buttons
- **Book (gold):** Booking Gold fill, ink text, Montserrat 800, 12px radius, 16px vertical padding; header and step variants are 8px radius and 14px text. Hover to Gold Pressed; press scales to 0.98 (motion-safe). Focus outline is ink.
- **Outline:** white fill, 1.5px brand border, brand text; hover fills brand with white text. Used for "Tanya dulu", "Balik ke Homepage", "Cuba lagi".
- **Filled brand:** brand fill, white text, hover brand-deep. Used for the status-page WhatsApp button.
- **Quiet:** white with a 1.5px line border and ink text; hover turns the border brand (Waze, Google Maps, Kembali).

### Chips
- **Fact chips:** Wall Tint pill, ink 13px bold text, brand 16px icon.
- **Drive-time pills:** Wall Tint pill, brand-deep 13px extrabold tabular numerals.

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** white; inset panels in Pale Wall at 8px radius.
- **Shadow Strategy:** see Elevation; booking surfaces only.
- **Border:** 1px hairline.
- **Internal Padding:** 16px on phones, 20 to 24px from `sm`.

### Inputs / Fields
- **Style:** white, 2px Field Grey border, 8px radius, 12px by 16px padding, ink text.
- **Focus:** border turns brand with a 2px brand ring at 20% opacity.
- **Error:** border and ring in danger; message below in danger text.

### Navigation
- **Header:** sticky, 64px, white at 95% with backdrop blur and a hairline bottom. Name in Playfair 800 brand on the left; section links (Montserrat 600 14px, ink-muted, hover brand) from `lg`; WhatsApp pill link in brand; gold Tempah Sekarang from `lg`.
- **Footer:** ink ground topped by the checker strip; Playfair name in white, links and text in On-Ink Muted turning white on hover.

### Night Strip and Calendar (signature)
One night language across the homepage 14-night strip and the `/booking` calendar. **Free:** white with a hairline border, ink numerals, hover border brand. **Booked:** Booked Grey fill, Trim Faint numerals with strikethrough, not clickable. **Chosen:** solid brand fill with white text. **Today:** a 4px ink dot under the numeral. The calendar adds **check-out** as an ink fill with white text and a Booked Red ring for a chosen night that is taken. A legend (12px swatches at 3px radius) sits under both.

### Photo Mosaic and Gallery
Cover plus four tiles; each image scales gently on hover (1.03 to 1.04, 700ms ease-out-expo, motion-safe). Any tile opens a full-screen white `<dialog>` with a sticky header and a one- or two-column photo list landing on the tapped photo.

### FAQ
Hairline-separated rows; the question is a full-width button with a brand chevron that rotates 180 degrees. The answer opens with a grid-rows 0fr to 1fr reveal (300ms ease-out-expo) plus opacity; reduced motion keeps only the fade.

### Motion
One gentle image hover scale, colour transitions (150 to 300ms), the FAQ reveal, a 320ms fade-up when a booking step or status appears, and a press scale on gold. Reduced-motion rules live in `globals.css` and swap travel for a plain fade.

## Do's and Don'ts

### Do:
- **Do** keep gold for the booking action only, with ink text on it.
- **Do** draw WhatsApp in brand blue-teal as the smaller, secondary choice beside the gold action.
- **Do** use white as the homepage ground and Pale Wall (cream) as the ground of `/booking` and `/booking/status`.
- **Do** separate content sections with a hairline `border-t` and 36px padding; use the checker strip only at the four joins.
- **Do** reuse the night language (free, booked, chosen, today) wherever dates are shown.
- **Do** write santai Malay with an English mix, and show only real photos, the real price and live free nights.
- **Do** gate any travel or scale animation behind motion-safe and add its reduced-motion fallback in `globals.css`.

### Don't:
- **Don't** make anything else gold: no gold links, borders, dividers, icons, or footer accents.
- **Don't** use WhatsApp green (#25D366 or any green fill) for the WhatsApp channel.
- **Don't** put a full-screen hero photo with a dark overlay and centred serif title on the homepage.
- **Don't** show reviews, ratings, stars, or testimonials, and don't claim wifi.
- **Don't** use the checker strip as a section divider between content blocks.
- **Don't** put white text on gold (2.1:1).
- **Don't** add shadows to content sections; lift only booking surfaces.
