import Image from "next/image";
import { CarIcon, FieldIcon, GrillIcon, KitchenIcon, PoolIcon, SnowIcon, SofaIcon, TvIcon } from "./icons";

const PHOTOS = [
    { src: "/facilities/kolam.jpg", label: "Kolam renang", alt: "Kolam renang private untuk dewasa dan budak-budak" },
    { src: "/facilities/dapur.jpg", label: "Dapur", alt: "Dapur lengkap dengan peti ais" },
    { src: "/facilities/santai.jpg", label: "Ruang santai", alt: "Ruang santai luar menghadap kolam" },
    { src: "/facilities/bbq.jpg", label: "BBQ", alt: "Ruang BBQ dengan peralatan dan meja" },
    { src: "/facilities/padi.jpg", label: "Sawah padi", alt: "Sawah padi menghijau keliling homestay" },
];

const AMENITIES = [
    { Icon: PoolIcon, label: "Kolam renang private, untuk dewasa dan budak-budak" },
    { Icon: SnowIcon, label: "Aircond dalam semua bilik" },
    { Icon: KitchenIcon, label: "Dapur lengkap dengan peti ais" },
    { Icon: GrillIcon, label: "Ruang dan peralatan BBQ" },
    { Icon: TvIcon, label: "TV di ruang tamu" },
    { Icon: CarIcon, label: "Tempat parking kereta" },
    { Icon: SofaIcon, label: "Ruang santai luar tepi kolam" },
    { Icon: FieldIcon, label: "View sawah padi" },
];

export default function Facilities() {
    return (
        <section id="kemudahan" aria-labelledby="kemudahan-heading" className="scroll-mt-20 border-t border-line py-9">
            <h2 id="kemudahan-heading" className="font-playfair text-2xl font-extrabold text-ink sm:text-[28px]">Apa yang ada</h2>

            {/* A native scroller: swipe on phones, scroll or Tab through on desktop. */}
            <ul className="-mx-4 mt-5 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:scroll-px-0 sm:px-0" aria-label="Gambar kemudahan">
                {PHOTOS.map((photo) => (
                    <li key={photo.src} className="w-[62%] shrink-0 snap-start sm:w-[42%] lg:w-[36%]">
                        <figure>
                            <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-wall">
                                <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 260px, 62vw" className="object-cover" />
                            </div>
                            <figcaption className="mt-2 text-sm font-bold text-ink">{photo.label}</figcaption>
                        </figure>
                    </li>
                ))}
            </ul>

            <ul className="mt-6 grid gap-x-8 gap-y-3.5 sm:grid-cols-2">
                {AMENITIES.map(({ Icon, label }) => (
                    <li key={label} className="flex items-center gap-3 text-[15px] font-medium text-ink">
                        <Icon className="h-6 w-6 shrink-0 text-brand" />
                        {label}
                    </li>
                ))}
            </ul>
        </section>
    );
}
