import type { Metadata } from "next";
import { ONLINE_BOOKING_ENABLED, ONLINE_BOOKING_PAUSED } from "@/app/lib/booking-mode";

export const metadata: Metadata = {
    title: "Tempahan | Tuah Suci Homestay Kedah",
    description: ONLINE_BOOKING_ENABLED
        ? "Tempah penginapan di Tuah Suci Homestay Kedah. Pilih tarikh, isi maklumat tetamu dan bayar deposit online."
        : ONLINE_BOOKING_PAUSED,
};

export default function BookingLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return children;
}
