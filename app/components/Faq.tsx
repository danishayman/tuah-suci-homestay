"use client";

import { useState } from 'react';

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

export default function Faq() {
    const faqItems = [
        {
            question: "Macam mana nak tempah?",
            answer: "Tekan Tempah Sekarang, pilih tarikh, isi nama dan nombor telefon, lepas tu bayar deposit online. Siap, tarikh anda terus dikunci dan kami hantar pengesahan. Kalau tersangkut, WhatsApp je kami di +6017-524 0056.",
        },
        {
            question: "Kena bayar penuh masa tempah ke?",
            answer: "Tak payah. Bayar deposit je dulu: RM50 untuk 1 hingga 3 malam, tambah RM50 setiap malam lepas tu. Deposit tu ditolak dari jumlah, dan baki bayar online masa check-in sebelum ambil kunci.",
        },
        {
            question: "Kalau cancel, deposit dapat balik tak?",
            answer: "Deposit tak boleh refund. Kalau ada hal nak tukar tarikh, WhatsApp kami dulu dan kami cuba bantu.",
        },
        {
            question: "Rumah ni sesuai untuk family dengan budak-budak?",
            answer: "Sesuai sangat. Satu rumah untuk group anda je, ada kawasan luas untuk budak-budak main, dan kolam renang untuk dewasa dan budak-budak. Pastikan budak-budak sentiasa diawasi bila dekat kolam ya.",
        },
        {
            question: "Kolam renang tu share dengan orang lain ke?",
            answer: "Tak. Kolam tu private, untuk tetamu yang tempah rumah je.",
        },
        {
            question: "Ada apa nak buat sekitar homestay?",
            answer: "Lepak tepi sawah padi, berenang, BBQ malam-malam. Kalau nak keluar, Muzium Padi 15 minit, dan bandar Alor Setar (Menara Alor Setar, Pekan Rabu, Masjid Zahir) dalam 25 minit.",
        },
        {
            question: "Boleh buat majlis kecil di sini?",
            answer: "Boleh untuk majlis kecil, asalkan jumlah orang yang bermalam tak lebih 12. WhatsApp kami dulu untuk bincang.",
        },
    ];

    const [openIndex, setOpenIndex] = useState<number | null>(null);

    const toggleFaq = (index: number) => {
        setOpenIndex(openIndex === index ? null : index);
    };

    return (
        <section id="soalan" aria-labelledby="soalan-heading" className="scroll-mt-20 border-t border-line py-9">
            <h2 id="soalan-heading" className="font-playfair text-2xl font-extrabold text-ink sm:text-[28px]">Soalan lazim</h2>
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
                Ada soalan lain? Call atau WhatsApp kami di{' '}
                <a href="tel:+60175240056" className="font-bold text-brand underline-offset-4 hover:underline">+6017-524 0056</a>.
            </p>
        </section>
    );
}
