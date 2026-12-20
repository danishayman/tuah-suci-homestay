import { BUSINESS } from "@/app/lib/business";
import { policyLinks } from "@/app/lib/policyLinks";
import Link from "next/link";
import { PHONE_DISPLAY, PHONE_TEL, WHATSAPP_URL } from "@/app/lib/content";
import { ArrowRightIcon, WhatsAppIcon } from "./icons";

const SOCIALS = [
    {
        label: "Facebook",
        href: "https://www.facebook.com/share/1Jd9jnZjX6/",
        path: "M9 8h-3v4h3v12h5v-12h3.642l.358-4h-4v-1.667c0-.955.192-1.333 1.115-1.333h2.885v-5h-3.808c-3.596 0-5.192 1.583-5.192 4.615v3.385z",
    },
    {
        label: "Instagram",
        href: "https://www.instagram.com/tuahsucihomestay",
        path: "M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z",
    },
    {
        label: "TikTok",
        href: "https://www.tiktok.com/@tuahsucihomestay",
        path: "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z",
    },
];

const LINKS = [
    { href: "#gambar", label: "Gambar" },
    { href: "#kemudahan", label: "Kemudahan" },
    { href: "#info", label: "Info penting" },
    { href: "#lokasi", label: "Lokasi" },
    { href: "#sekitar", label: "Tempat berdekatan" },
    { href: "#soalan", label: "Soalan lazim" },
];

/** The page's close: one last invitation to book, then the footer. */
export function ClosingCall() {
    return (
        <section aria-labelledby="closing-heading" className="bg-wall">
            <div className="mx-auto flex max-w-6xl flex-col items-start gap-5 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between">
                <div>
                    <h2 id="closing-heading" className="font-playfair text-[28px] font-extrabold leading-tight text-ink sm:text-4xl">
                        Jom bercuti di Tuah Suci
                    </h2>
                    <p className="mt-2 max-w-[48ch] text-[15px] text-ink-muted">
                        Dah ada tarikh pilihan? Sahkan tempahan dengan deposit serendah RM50.
                    </p>
                </div>
                <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                    <Link
                        href="/booking"
                        className="flex items-center justify-center gap-2 rounded-xl bg-gold px-6 py-4 text-[17px] font-extrabold text-ink transition-colors hover:bg-gold-hover"
                    >
                        Tempah Sekarang
                        <ArrowRightIcon className="h-5 w-5" />
                    </Link>
                    <a
                        href={WHATSAPP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-2 rounded-xl border-[1.5px] border-brand bg-white px-6 py-4 text-[15px] font-bold text-brand transition-colors hover:bg-brand hover:text-white"
                    >
                        <WhatsAppIcon className="h-5 w-5" />
                        Tanya di WhatsApp
                    </a>
                </div>
            </div>
        </section>
    );
}

export default function Footer() {
    const currentYear = new Date().getFullYear();

    return (
        <footer id="site-footer" className="bg-ink text-white">
            <div className="porch-tiles" aria-hidden="true" />
            <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-10 pt-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
                <div>
                    <p className="font-playfair text-2xl font-extrabold text-white">Tuah Suci Homestay</p>
                    <p className="mt-3 max-w-[40ch] text-sm leading-relaxed text-on-dark-muted">
                        Homestay dengan private pool di Pokok Sena, Kedah. Sesuai untuk percutian keluarga.
                    </p>
                    <div className="mt-4 flex gap-1">
                        {SOCIALS.map((social) => (
                            <a
                                key={social.label}
                                href={social.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={social.label}
                                className="-ml-2 p-2.5 text-on-dark-muted transition-colors hover:text-white"
                            >
                                <svg aria-hidden="true" className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24"><path d={social.path} /></svg>
                            </a>
                        ))}
                    </div>
                </div>

                <nav aria-label="Pautan pantas">
                    <h2 className="text-sm font-bold text-white">Pautan pantas</h2>
                    <ul className="mt-3 grid grid-cols-2 gap-x-4 md:grid-cols-1">
                        {LINKS.map((link) => (
                            <li key={link.href}>
                                <a href={link.href} className="block py-1.5 text-sm text-on-dark-muted transition-colors hover:text-white">{link.label}</a>
                            </li>
                        ))}
                    </ul>
                </nav>

                <div>
                    <h2 className="text-sm font-bold text-white">Hubungi kami</h2>
                    <address className="mt-3 text-sm not-italic leading-relaxed text-on-dark-muted">
                        No 124, Kampung Teluk Jamat<br />
                        06400 Pokok Sena, Kedah Darul Aman
                    </address>
                    <p className="mt-3 text-sm">
                        <a href={PHONE_TEL} className="inline-block py-1 text-on-dark-muted transition-colors hover:text-white">{PHONE_DISPLAY}</a>
                    </p>
                    <p className="text-sm">
                        <a href={`mailto:${BUSINESS.supportEmail}`} className="inline-block break-all py-1 text-on-dark-muted transition-colors hover:text-white">{BUSINESS.supportEmail}</a>
                    </p>
                </div>
            </div>
            <div className="border-t border-white/10 px-4 pb-28 pt-5 text-center text-xs text-on-dark-muted lg:pb-5">
                <nav aria-label="Dasar tempahan" className="mb-3 flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm">
                    {policyLinks.map(({ href, english }) => (
                        <Link key={href} href={href} lang="en" className="py-2 hover:text-white hover:underline">{english}</Link>
                    ))}
                </nav>
                © {currentYear} Tuah Suci Homestay. Hak cipta terpelihara. · Created by{" "}
                <Link href="https://danishaiman.com" target="_blank" rel="noopener noreferrer" className="text-on-dark-muted underline underline-offset-4 transition-colors hover:text-white">
                    danishayman
                </Link>
            </div>
        </footer>
    );
}
