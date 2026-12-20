import { CardIcon, ClockIcon, DoorOutIcon, LockIcon, TagIcon } from "./icons";

const ROWS = [
    { Icon: ClockIcon, term: "Check-in", detail: "3.00 petang" },
    { Icon: DoorOutIcon, term: "Check-out", detail: "12.00 tengah hari" },
    { Icon: TagIcon, term: "Harga", detail: "RM350 semalam, untuk satu rumah" },
    {
        Icon: LockIcon,
        term: "Deposit",
        detail: "RM50 untuk 1 hingga 3 malam. Mulai malam keempat, deposit bertambah RM50 bagi setiap malam tambahan. Deposit ditolak daripada jumlah bayaran dan tidak akan dikembalikan jika tempahan dibatalkan.",
    },
    { Icon: CardIcon, term: "Baki", detail: "Baki boleh dibayar secara online bila-bila masa selepas tempahan disahkan. Bayaran awal tidak wajib: anda juga boleh membayar pada hari check-in sebelum mengambil kunci." },
];

export default function StayInfo() {
    return (
        <section id="info" aria-labelledby="info-heading" className="scroll-mt-20 border-t border-line py-9">
            <h2 id="info-heading" className="font-playfair text-2xl font-extrabold text-ink sm:text-[28px]">Info penting</h2>
            <dl className="mt-5 divide-y divide-line">
                {ROWS.map(({ Icon, term, detail }) => (
                    <div key={term} className="grid grid-cols-[auto_7rem_1fr] items-start gap-x-3 py-3.5 sm:grid-cols-[auto_9rem_1fr]">
                        <Icon className="mt-0.5 h-5 w-5 text-brand" />
                        <dt className="text-[15px] font-bold text-ink">{term}</dt>
                        <dd className="text-[15px] leading-relaxed text-ink-muted">{detail}</dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}
