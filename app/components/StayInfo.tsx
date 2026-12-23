import { CardIcon, ClockIcon, DoorOutIcon, LockIcon, TagIcon } from "./icons";
import { formatRM, todayInMalaysia, type Pricing } from "@/app/lib/pricing";
import { formatDate } from "@/app/lib/dateFormat";
import { ONLINE_BOOKING_ENABLED } from "@/app/lib/booking-mode";

const ROWS = [
    { Icon: ClockIcon, term: "Check-in", detail: "3.00 petang" },
    { Icon: DoorOutIcon, term: "Check-out", detail: "12.00 tengah hari" },
];

const PAYMENT_ROWS = [
    {
        Icon: LockIcon,
        term: "Deposit",
        detail: "RM50 untuk 1 hingga 3 malam. Lepas tu, tambah RM50 untuk setiap malam tambahan. Deposit ni sebahagian daripada jumlah bayaran dan tak dipulangkan kalau batalkan tempahan.",
    },
    { Icon: CardIcon, term: "Baki", detail: "Bila tempahan dah sah, boleh bayar baki online bila-bila masa. Tak perlu bayar awal. Boleh juga bayar pada hari check-in sebelum ambil kunci." },
];

export default function StayInfo({ pricing }: { pricing: Pricing }) {
    const today = todayInMalaysia();
    const special = pricing.specialRates.filter((rate) => rate.lastNight >= today).map((rate) => {
        const dates = rate.firstNight === rate.lastNight
            ? `malam ${formatDate(rate.firstNight)}`
            : `malam ${formatDate(rate.firstNight)} hingga ${formatDate(rate.lastNight)}`;
        return `${rate.label}: ${formatRM(rate.nightlyRate)} semalam (${dates}).`;
    });
    const price = {
        Icon: TagIcon,
        term: "Harga",
        detail: [`${formatRM(pricing.nightlyRate)} semalam, untuk satu rumah${special.length ? "." : ""}`, ...special].join(" "),
    };
    return (
        <section id="info" aria-labelledby="info-heading" className="scroll-mt-20 border-t border-line py-9">
            <h2 id="info-heading" className="font-playfair text-2xl font-extrabold text-ink sm:text-[28px]">Info penting</h2>
            <dl className="mt-5 divide-y divide-line">
                {[...ROWS, price, ...(ONLINE_BOOKING_ENABLED ? PAYMENT_ROWS : [])].map(({ Icon, term, detail }) => (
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
