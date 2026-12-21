"use client";

import { useState } from 'react';
import { ONLINE_BOOKING_ENABLED } from '@/app/lib/booking-mode';

type FaqItemProps = {
    id: string;
    question: string;
    answer: string;
    isOpen: boolean;
    toggleOpen: () => void;
};

const FaqItem = ({ id, question, answer, isOpen, toggleOpen }: FaqItemProps) => {
    const buttonId = `${id}-question`;
    const panelId = `${id}-answer`;
    return (
        <div className="border-b border-line">
            <h3>
                <button
                    type="button"
                    id={buttonId}
                    className="w-full text-left py-4 flex justify-between items-center gap-4 cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    onClick={toggleOpen}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                >
                    <span className="font-bold text-ink text-[15px] sm:text-base">{question}</span>
                    <svg
                        className={`w-5 h-5 shrink-0 text-brand transition-transform duration-300 ${isOpen ? 'transform rotate-180' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        xmlns="http://www.w3.org/2000/svg"
                        aria-hidden="true"
                    >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                </button>
            </h3>
            {/* grid-rows 0fr→1fr animates to the answer's real height, so long answers are never clipped. */}
            <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                inert={!isOpen}
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out-expo motion-reduce:transition-opacity ${isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
            >
                <div className="overflow-hidden">
                    <p className="text-ink-muted text-[15px] leading-relaxed pb-4 pr-8 text-pretty">{answer}</p>
                </div>
            </div>
        </div>
    );
};

const bookingQuestions = [
    {
        question: "Macam mana nak tempah?",
        answer: "Tekan Tempah Sekarang, pilih tarikh check-in dan check-out, lepas tu isi maklumat tetamu. Bila kami terima deposit, tempahan terus sah. Kalau perlukan bantuan, WhatsApp kami di +60 17-524 0056.",
    },
    {
        question: "Kena bayar penuh masa tempah?",
        answer: "Tak perlu. Untuk 1 hingga 3 malam, deposit cuma RM50. Mulai malam keempat, tambah RM50 untuk setiap malam tambahan. Deposit ni sebahagian daripada jumlah bayaran. Bila tempahan dah sah, boleh bayar baki online bila-bila masa, termasuk pada hari check-in sebelum ambil kunci.",
    },
    {
        question: "Kalau saya batalkan tempahan, boleh dapat balik deposit?",
        answer: "Kalau batalkan tempahan, deposit tak dipulangkan. Nak tukar tarikh? WhatsApp kami dulu supaya kami boleh semak tarikh kosong.",
    },
];

export default function Faq() {
    const faqItems = [
        ...(ONLINE_BOOKING_ENABLED ? bookingQuestions : []),
        {
            question: "Sesuai tak kalau bawa anak kecil?",
            answer: "Sesuai. Ada ruang untuk anak-anak bermain dan kolam renang untuk kanak-kanak dan orang dewasa. Ibu bapa atau penjaga kena sentiasa awasi anak-anak di kawasan kolam.",
        },
        {
            question: "Kena kongsi kolam dengan tetamu lain?",
            answer: "Tak perlu. Sepanjang menginap di sini, satu rumah dan kolam renang untuk anda dan tetamu yang datang bersama saja.",
        },
        {
            question: "Apa yang menarik dekat sini?",
            answer: "Boleh berenang, buat BBQ atau santai sambil tengok sawah. Kalau naik kereta, Muzium Padi lebih kurang 15 minit dari sini. Menara Alor Setar, Pekan Rabu dan Masjid Zahir pula sekitar 25 minit.",
        },
        {
            question: "Boleh buat majlis kecil di homestay?",
            answer: "Boleh. WhatsApp kami dulu untuk bincang tentang majlis tu.",
        },
    ];

    const [openIndex, setOpenIndex] = useState<number | null>(null);

    const toggleFaq = (index: number) => {
        setOpenIndex(openIndex === index ? null : index);
    };

    return (
        <section id="soalan" aria-labelledby="soalan-heading" className="scroll-mt-20 border-t border-line py-9">
            <h2 id="soalan-heading" className="font-playfair text-2xl font-extrabold text-ink sm:text-[28px]">Soalan yang selalu ditanya</h2>
            <div className="mt-3">
                {faqItems.map((item, index) => (
                    <FaqItem
                        key={index}
                        id={`faq-${index}`}
                        question={item.question}
                        answer={item.answer}
                        isOpen={openIndex === index}
                        toggleOpen={() => toggleFaq(index)}
                    />
                ))}
            </div>
            <p className="mt-5 text-sm text-ink-muted">
                Ada soalan lain? Telefon atau WhatsApp kami di{' '}
                <a href="tel:+60175240056" className="font-bold text-brand underline-offset-4 hover:underline">+6017-524 0056</a>.
            </p>
        </section>
    );
}
