import type { Metadata } from "next";
import PricingProvider from "@/app/components/PricingProvider";
import { getDisplayPricing } from "@/app/lib/prices";
import OnlineBookingProvider from "@/app/components/OnlineBookingProvider";
import { isOnlineBookingOn } from "@/app/lib/site-settings";

export const metadata: Metadata = {
    title: "Tempahan | Tuah Suci Homestay Kedah",
    description: "Tempah penginapan di Tuah Suci Homestay Kedah.",
};

// Rebuilt when prices or online booking change on the admin page, and hourly in case they could not be loaded.
export const revalidate = 3600;

export default async function BookingLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    const [pricing, onlineBooking] = await Promise.all([getDisplayPricing(), isOnlineBookingOn()]);
    return (
        <OnlineBookingProvider on={onlineBooking}>
            <PricingProvider pricing={pricing}>{children}</PricingProvider>
        </OnlineBookingProvider>
    );
}
