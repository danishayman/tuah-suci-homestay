import Image from "next/image";
import Link from "next/link";
import { WHATSAPP_URL } from "@/app/lib/content";
import { ONLINE_BOOKING_ENABLED } from "@/app/lib/booking-mode";
import { WhatsAppIcon } from "./icons";

const SECTIONS = [
    { href: "#kemudahan", label: "Kemudahan" },
    { href: "#info", label: "Info penting" },
    { href: "#lokasi", label: "Lokasi" },
    { href: "#soalan", label: "Soalan" },
];

export default function SiteHeader() {
    return (
        <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
                <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap font-playfair text-lg sm:gap-2.5 font-extrabold text-brand sm:text-2xl">
                    <Image src="/logo-mark.png" alt="" width={304} height={256} priority className="h-8 w-auto sm:h-10" />
                    Tuah Suci Homestay
                </Link>

                <nav aria-label="Bahagian halaman" className="hidden items-center gap-7 lg:flex">
                    {SECTIONS.map((section) => (
                        <a key={section.href} href={section.href} className="text-sm font-semibold text-ink-muted transition-colors hover:text-brand">
                            {section.label}
                        </a>
                    ))}
                </nav>

                <div className="flex items-center gap-2">
                    <a
                        href={WHATSAPP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 rounded-full px-3 py-2.5 text-sm font-bold text-brand transition-colors hover:bg-wall"
                    >
                        <WhatsAppIcon className="h-5 w-5 sm:h-[18px] sm:w-[18px]" />
                        <span className="sr-only sm:not-sr-only">WhatsApp</span>
                    </a>
                    {ONLINE_BOOKING_ENABLED && <Link
                        href="/booking"
                        className="hidden rounded-lg bg-gold px-4 py-2.5 text-sm font-bold text-ink transition-colors hover:bg-gold-hover lg:block"
                    >
                        Tempah Sekarang
                    </Link>}
                </div>
            </div>
        </header>
    );
}
