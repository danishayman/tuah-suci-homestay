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

export default function Home() {
    return (
        <>
            <SiteHeader />
            <main>
                <PhotoMosaic />

                {/* Phones: details, then the booking box, then the rest. Desktop: the box sits sticky beside everything. */}
                <div className="mx-auto grid max-w-6xl gap-x-14 px-4 pb-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:pb-14">
                    <div className="lg:col-start-1">
                        <Overview />
                    </div>
                    <aside className="mt-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-8" aria-label="Tempahan">
                        <div className="lg:sticky lg:top-24">
                            <BookingBox />
                        </div>
                    </aside>
                    <div className="mt-8 lg:col-start-1 lg:mt-5">
                        <div className="pb-9">
                            <About />
                        </div>
                        <Facilities />
                        <StayInfo />
                        <Location />
                        <NearbyAttractions />
                        <Faq />
                    </div>
                </div>

                <ClosingCall />
            </main>
            <Footer />
            <MobileBookingBar />
            <Analytics />
        </>
    );
}
