import { Analytics } from "@vercel/analytics/next";
import SiteHeader from "./components/SiteHeader";
import PhotoMosaic from "./components/PhotoMosaic";
import Overview, { About } from "./components/Overview";
import BookingBox from "./components/BookingBox";
import Facilities from "./components/Facilities";
import StayInfo from "./components/StayInfo";
import Location from "./components/Location";
import NearbyAttractions from "./components/NearbyAttractions";
import Faq from "./components/Faq";
import Footer, { ClosingCall } from "./components/Footer";
import MobileBookingBar from "./components/MobileBookingBar";
import { ONLINE_BOOKING_PAUSED } from "./lib/booking-mode";
import { isOnlineBookingOn } from "./lib/site-settings";
import { WHATSAPP_URL } from "./lib/content";
import PricingProvider from "./components/PricingProvider";
import { getDisplayPricing } from "./lib/prices";

// Rebuilt when prices or online booking change on the admin page, and hourly in case they could not be loaded.
export const revalidate = 3600;

export default async function Home() {
    const [pricing, onlineBooking] = await Promise.all([getDisplayPricing(), isOnlineBookingOn()]);
    return (
        <PricingProvider pricing={pricing}>
            <SiteHeader onlineBooking={onlineBooking} />
            <main>
                <PhotoMosaic />

                {/* Phones: details, then the booking box, then the rest. Desktop: the box sits sticky beside everything. */}
                <div className="mx-auto grid max-w-6xl gap-x-14 px-4 pb-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:pb-14">
                    <div className="lg:col-start-1">
                        <Overview />
                    </div>
                    <aside className="mt-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-8" aria-label="Tempahan">
                        <div className="lg:sticky lg:top-24">
                            {onlineBooking ? <BookingBox /> : (
                                <section className="rounded-2xl border border-line bg-white p-5">
                                    <h2 className="font-playfair text-xl font-extrabold text-ink">Tempahan melalui WhatsApp</h2>
                                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">{ONLINE_BOOKING_PAUSED}</p>
                                    <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex rounded-lg bg-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-deep">
                                        WhatsApp Kami
                                    </a>
                                </section>
                            )}
                        </div>
                    </aside>
                    <div className="mt-8 lg:col-start-1 lg:mt-5">
                        <div className="pb-9">
                            <About />
                        </div>
                        <Facilities />
                        <StayInfo pricing={pricing} onlineBooking={onlineBooking} />
                        <Location />
                        <NearbyAttractions />
                        <Faq onlineBooking={onlineBooking} />
                    </div>
                </div>

                {onlineBooking && <ClosingCall />}
            </main>
            <Footer onlineBooking={onlineBooking} />
            {onlineBooking && <MobileBookingBar />}
            <Analytics />
        </PricingProvider>
    );
}
