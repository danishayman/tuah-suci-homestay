import { CardIcon, ClockIcon, DoorOutIcon, LockIcon, PeopleIcon, TagIcon } from "./icons";

const ROWS = [
    { Icon: ClockIcon, term: "Check-in", detail: "3.00 petang" },
    { Icon: DoorOutIcon, term: "Check-out", detail: "12.00 tengah hari" },
    { Icon: PeopleIcon, term: "Tetamu", detail: "Maksimum 12 orang" },
    { Icon: TagIcon, term: "Harga", detail: "RM350 semalam, untuk satu rumah" },
    {
        Icon: LockIcon,
        term: "Deposit",
        detail: "RM50 untuk 1 hingga 3 malam, tambah RM50 setiap malam lepas tu. Deposit tak boleh refund, dan ditolak dari jumlah bayaran.",
    },
    { Icon: CardIcon, term: "Baki", detail: "Bayar online dari hari check-in sampai hari check-out." },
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
