import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Tempahan | Tuah Suci Homestay Kedah",
    description: "Tempah penginapan di Tuah Suci Homestay Kedah. Pilih tarikh, isi maklumat, dan buat pembayaran secara dalam talian.",
};

export default function BookingLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return children;
}
