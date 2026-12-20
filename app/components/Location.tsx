import { BUSINESS } from "@/app/lib/business";
import Image from "next/image";
import { PHONE_DISPLAY, PHONE_TEL } from "@/app/lib/content";
import { MailIcon, MapPinIcon, PhoneIcon } from "./icons";

const WAZE_URL = "https://www.waze.com/en/live-map/directions/my/kedah/pokok-sena/kampung-telok-jamat?place=ChIJibzyFzhPSzARV_Ci9xYfHxc";
const MAPS_URL = "https://maps.app.goo.gl/CiCvGFBjiF4YNd9z7";

export default function Location() {
    return (
        <section id="lokasi" aria-labelledby="lokasi-heading" className="scroll-mt-20 border-t border-line py-9">
            <h2 id="lokasi-heading" className="font-playfair text-2xl font-extrabold text-ink sm:text-[28px]">Lokasi</h2>

            <div className="mt-5 grid gap-6 md:grid-cols-[1.2fr_1fr]">
                {/* The wall tint shows while the map loads or if Google Maps is blocked. */}
                <div className="relative h-72 overflow-hidden rounded-2xl border border-line bg-wall md:h-full md:min-h-80">
                    <iframe
                        src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3016.5744451331752!2d100.45532039999999!3d6.1304302999999996!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x304b4f7face7aba3%3A0x16f23158a1f12a85!2sTuah%20Suci%20Homestay!5e1!3m2!1sen!2smy!4v1753414204387!5m2!1sen!2smy"
                        width="100%"
                        height="100%"
                        style={{ border: 0 }}
                        allowFullScreen
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                        title="Peta lokasi Tuah Suci Homestay"
                        className="absolute inset-0"
                    />
                </div>

                <div>
                    <ul className="space-y-4 text-[15px]">
                        <li className="flex gap-3">
                            <MapPinIcon className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                            <address className="not-italic leading-relaxed text-ink">
                                Tuah Suci Homestay<br />
                                No 124, Kampung Teluk Jamat<br />
                                06400 Pokok Sena, Kedah Darul Aman
                            </address>
                        </li>
                        <li className="flex items-center gap-3">
                            <PhoneIcon className="h-5 w-5 shrink-0 text-brand" />
                            <a href={PHONE_TEL} className="py-1.5 font-semibold text-brand underline-offset-4 hover:underline">{PHONE_DISPLAY}</a>
                        </li>
                        <li className="flex items-center gap-3">
                            <MailIcon className="h-5 w-5 shrink-0 text-brand" />
                            <a href={`mailto:${BUSINESS.supportEmail}`} className="break-all py-1.5 font-semibold text-brand underline-offset-4 hover:underline">{BUSINESS.supportEmail}</a>
                        </li>
                    </ul>

                    <div className="mt-6 grid grid-cols-2 gap-3">
                        <a
                            href={WAZE_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-center gap-2 rounded-xl border-[1.5px] border-line bg-white px-4 py-3 text-sm font-bold text-ink transition-colors hover:border-brand"
                        >
                            <Image src="/waze-logo.png" alt="" width={20} height={20} className="object-contain" />
                            Waze
                        </a>
                        <a
                            href={MAPS_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-center gap-2 rounded-xl border-[1.5px] border-line bg-white px-4 py-3 text-sm font-bold text-ink transition-colors hover:border-brand"
                        >
                            <Image src="/google-maps-logo.svg" alt="" width={20} height={20} className="object-contain" />
                            Google Maps
                        </a>
                    </div>
                </div>
            </div>
        </section>
    );
}
