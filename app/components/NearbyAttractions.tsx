import Image from "next/image";

type Attraction = {
    title: string;
    description: string;
    distance: string;
    imagePath: string;
    linkUrl?: string;
    altText: string;
};

// Drive times from the house, by car.
const attractions: Attraction[] = [
        {
            title: "Muzium Padi",
            description: "Menghormati warisan padi Malaysia dengan pameran interaktif mengenai penanaman dan pemprosesan padi.",
            distance: "15 min",
            imagePath: "/attractions/muzium-padi.jpg",
            linkUrl: "https://maps.app.goo.gl/UGVGLcRbS2Ke24A27",
            altText: "Muzium Padi Alor Setar - tempat menarik berhampiran homestay Kedah dengan pameran warisan padi Malaysia"
        },
        {
            title: "Menara Alor Setar",
            description: "Menara telekomunikasi dan pelancongan setinggi 165.5 meter dengan pemandangan panoramik bandar Alor Setar.",
            distance: "25 min",
            imagePath: "/attractions/menara-alor-setar.jpg",
            linkUrl: "https://maps.app.goo.gl/2nn1HfkReHJ1XbyF9",
            altText: "Menara Alor Setar 165.5 meter - landmark terkenal dekat homestay Pokok Sena dengan pemandangan panoramik"
        },
        {
            title: "Masjid Zahir",
            description: "Salah satu masjid tertua dan terindah di Malaysia dengan seni bina Islam yang menakjubkan.",
            distance: "25 min",
            imagePath: "/attractions/masjid-zahir.jpg",
            linkUrl: "https://maps.app.goo.gl/ePegdcqnQ2xLJ8i47",
            altText: "Masjid Zahir Alor Setar - masjid bersejarah dengan seni bina Islam indah berhampiran homestay Kedah"
        },
        {
            title: "Bukit Mak Cun",
            description: "Tempat menarik untuk hiking dan menikmati pemandangan indah dari puncak bukit.",
            distance: "50 min",
            imagePath: "/attractions/bukit-kokdiang.jpg",
            linkUrl: "https://maps.app.goo.gl/8WjugKsa97W741wZA",
            altText: "Bukit Mak Cun Kedah - destinasi hiking dengan pemandangan indah dekat homestay Tuah Suci"
        },
        {
            title: "Dataran Balai Besar",
            description: "Kawasan bersejarah dan pusat aktiviti budaya di jantung bandar Alor Setar.",
            distance: "25 min",
            imagePath: "/attractions/dataran-balai-besar.jpg",
            linkUrl: "https://maps.app.goo.gl/ChCUyENGBrDyH9To6",
            altText: "Dataran Balai Besar Alor Setar - kawasan bersejarah dan budaya dekat homestay Pokok Sena Kedah"
        },
        {
            title: "Pekan Rabu",
            description: "Pasar tradisional ikonik dengan pelbagai barangan tempatan, kraftangan dan makanan tradisional.",
            distance: "25 min",
            imagePath: "/attractions/pekan-rabu.jpg",
            linkUrl: "https://maps.app.goo.gl/PsTwarEm127RkoK36",
            altText: "Pekan Rabu Alor Setar - pasar tradisional dengan barangan tempatan dekat homestay keluarga Kedah"
        },
        {
            title: "Hospital Sultanah Bahiyah",
            description: "Hospital utama di Kedah dengan pelbagai kemudahan perubatan dan pakar.",
            distance: "5 min",
            imagePath: "/attractions/hospital-sultanah-bahiyah.jpg",
            linkUrl: "https://maps.app.goo.gl/PMANWERJTUxZqBzB9",
            altText: "Hospital Sultanah Bahiyah - hospital utama Kedah yang sangat dekat dengan homestay Tuah Suci"
        },
        {
            title: "Lapangan Terbang Sultan Abdul Halim",
            description: "Lapangan terbang utama di Kedah yang menghubungkan negeri ini dengan destinasi lain.",
            distance: "20 min",
            imagePath: "/attractions/lapangan-terbang.jpg",
            linkUrl: "https://maps.app.goo.gl/2tviEyF1njjzG73P9",
            altText: "Lapangan Terbang Sultan Abdul Halim - airport Kedah dengan akses mudah dari homestay Pokok Sena"
        },
        {
            title: "Aman Central Mall",
            description: "Pusat membeli-belah moden dengan pelbagai kedai, restoran dan hiburan.",
            distance: "20 min",
            imagePath: "/attractions/aman-central-mall.jpg",
            linkUrl: "https://maps.app.goo.gl/U9eDFwuWr8qg6ioW9",
            altText: "Aman Central Mall Alor Setar - pusat shopping moden dengan akses mudah dari homestay Kedah"
        }
    ];

export default function NearbyAttractions() {
    return (
        <section id="sekitar" aria-labelledby="sekitar-heading" className="scroll-mt-20 border-t border-line py-9">
            <h2 id="sekitar-heading" className="font-playfair text-2xl font-extrabold text-ink sm:text-[28px]">Tempat berdekatan</h2>
            <p className="mt-1 text-sm font-semibold text-ink-muted">Anggaran masa memandu dari homestay.</p>

            <ul className="mt-4 divide-y divide-line">
                {attractions.map((place) => (
                    <li key={place.title} className="flex items-center gap-3.5 py-3.5">
                        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-wall">
                            <Image src={place.imagePath} alt={place.altText} fill sizes="64px" className="object-cover" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <h3 className="text-[15px] font-bold leading-snug text-ink">{place.title}</h3>
                            <p className="mt-0.5 line-clamp-2 text-[13px] sm:line-clamp-1 text-ink-muted">{place.description}</p>
                            {place.linkUrl && (
                                <a
                                    href={place.linkUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-0.5 inline-block py-1 text-[13px] font-bold text-brand underline-offset-4 hover:underline"
                                    aria-label={`Buka ${place.title} di Google Maps`}
                                >
                                    Buka di Maps
                                </a>
                            )}
                        </div>
                        <span className="shrink-0 rounded-full bg-wall px-2.5 py-1 text-[13px] font-extrabold tabular-nums text-brand-deep">
                            {place.distance}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}
