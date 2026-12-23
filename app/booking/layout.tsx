import type { Metadata } from "next";
import PricingProvider from "@/app/components/PricingProvider";
import { getDisplayPricing } from "@/app/lib/prices";
import { ONLINE_BOOKING_ENABLED, ONLINE_BOOKING_PAUSED } from "@/app/lib/booking-mode";

export const metadata: Metadata = {
    title: "Tempahan | Tuah Suci Homestay Kedah",
    description: ONLINE_BOOKING_ENABLED
        ? "Tempah penginapan di Tuah Suci Homestay Kedah. Pilih tarikh, isi maklumat tetamu dan bayar deposit online."
        : ONLINE_BOOKING_PAUSED,
};

// Rebuilt when a price changes on the admin page, and hourly in case the prices could not be loaded.
export const revalidate = 3600;

export default async function BookingLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return <PricingProvider pricing={await getDisplayPricing()}>{children}</PricingProvider>;
}
