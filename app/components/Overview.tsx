import { BathIcon, BedIcon, GrillIcon, PeopleIcon, PoolIcon } from "./icons";

const FACTS = [
    { Icon: PeopleIcon, label: "Max 12 orang" },
    { Icon: BedIcon, label: "3 bilik tidur" },
    { Icon: BathIcon, label: "2 bilik air" },
    { Icon: PoolIcon, label: "Kolam private" },
    { Icon: GrillIcon, label: "BBQ" },
];

export default function Overview() {
    return (
        <section aria-labelledby="page-title" className="pt-5 lg:pt-8">
            <h1 id="page-title" className="font-playfair text-[28px] font-extrabold leading-[1.12] text-ink text-balance sm:text-4xl">
                Rumah kolam private, tengah sawah padi Kedah
            </h1>
            <p className="mt-2 text-sm font-semibold text-ink-muted sm:text-base">
                Tuah Suci Homestay · Pokok Sena, Kedah · 25 min ke bandar Alor Setar
            </p>

            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Ringkasan rumah">
                {FACTS.map(({ Icon, label }) => (
                    <li key={label} className="flex items-center gap-1.5 rounded-full bg-wall px-3 py-1.5 text-[13px] font-bold text-ink">
                        <Icon className="h-4 w-4 text-brand" />
                        {label}
                    </li>
                ))}
            </ul>
        </section>
    );
}

/** Sits under the booking box on phones, so the box starts on the first screen; on desktop it follows the fact chips. */
export function About() {
    return (
        <p className="max-w-[62ch] text-[15.5px] leading-relaxed text-ink-muted">
            Satu rumah penuh untuk family atau geng anda. Ada kolam renang private, dapur lengkap, ruang BBQ, dan
            view sawah padi keliling rumah. Semua bilik ada aircond. Sesuai untuk balik kampung, cuti dengan
            kawan-kawan, majlis kecil, atau stay dekat Alor Setar.
        </p>
    );
}
