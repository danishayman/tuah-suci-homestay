import { SITE_URL } from "@/app/lib/site";
import { ONLINE_BOOKING_ENABLED } from "@/app/lib/booking-mode";
import type { Metadata } from "next";
import "./globals.css";
import { Montserrat, Playfair_Display } from "next/font/google";
import StructuredData from "./components/StructuredData";

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Tuah Suci Homestay Kedah - Homestay Terbaik di Pokok Sena",
  description: `Homestay mewah di Kedah dengan 3 bilik tidur, kolam renang, dan pemandangan indah. Lokasi strategik di Pokok Sena, berhampiran tarikan popular.${ONLINE_BOOKING_ENABLED ? ' Tempah sekarang!' : ''}`,
  keywords: [
    "homestay kedah", "homestay pokok sena", "penginapan kedah", 
    "homestay kolam renang", "homestay keluarga kedah", "Tuah Suci Homestay",
    "homestay alor setar", "penginapan murah kedah", "homestay swimming pool kedah"
  ],
  authors: [{ name: "Tuah Suci Homestay" }],
  creator: "Tuah Suci Homestay",
  publisher: "Tuah Suci Homestay",
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: SITE_URL
  },
  openGraph: {
    type: "website",
    locale: "ms_MY",
    url: SITE_URL,
    title: "Tuah Suci Homestay Kedah - Homestay Terbaik di Pokok Sena",
    description: "Homestay mewah dengan 3 bilik tidur, kolam renang dan pemandangan indah di Kedah. Lokasi strategik di Pokok Sena dengan kemudahan moden.",
    siteName: "Tuah Suci Homestay",
    images: [
      {
        url: "/hero-image.jpg",
        width: 1200,
        height: 630,
        alt: "Tuah Suci Homestay - Homestay mewah dengan kolam renang di Kedah"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "Tuah Suci Homestay Kedah - Homestay Terbaik di Pokok Sena",
    description: "Homestay mewah dengan 3 bilik tidur, kolam renang dan pemandangan indah di Kedah",
    images: ["/hero-image.jpg"]
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1
    }
  },
  // Add `verification: { google: "<code>" }` here once Search Console issues a code.
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ms" className={`${montserrat.variable} ${playfair.variable} motion-safe:scroll-smooth`}>
      <head>
        <meta name="apple-mobile-web-app-title" content="Homestay" />
        <meta name="theme-color" content="#2F6F80" />
        <meta name="msapplication-TileColor" content="#2F6F80" />
        <StructuredData type="homepage" />
      </head>
      <body className="font-sans antialiased" suppressHydrationWarning={true}>
        {children}
      </body>
    </html>
  );
}
