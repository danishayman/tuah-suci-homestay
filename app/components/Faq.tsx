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
        <div className="border-b border-brand/20 last:border-b-0">
            <h3>
                <button
                    type="button"
                    id={buttonId}
                    className="w-full text-left py-4 px-2 flex justify-between items-center gap-4 cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                    onClick={toggleOpen}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                >
                    <span className="font-montserrat font-semibold text-ink text-base sm:text-lg">{question}</span>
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
                    <p className="text-ink-muted font-montserrat text-sm sm:text-base pb-4 px-2 text-pretty">{answer}</p>
                </div>
            </div>
        </div>
    );
};

export default function Faq() {
    const faqItems = [
        {
            question: "Bilakah waktu daftar masuk dan daftar keluar?",
            answer: "Daftar masuk pada jam 3.00 petang dan daftar keluar pada jam 12.00 tengah hari."
        },
        {
            question: "Berapa jumlah bilik dan katil yang tersedia?",
            answer: "Tuah Suci Homestay menawarkan 3 bilik tidur dengan kapasiti maksimum 12 orang. Terdapat 2 bilik mandi untuk keselesaan tetamu."
        },
        {
            question: "Adakah tempat ini sesuai untuk keluarga dengan anak-anak?",
            answer: "Ya, homestay kami sangat sesuai untuk keluarga. Kami menyediakan kawasan luas untuk anak-anak bermain, termasuk kawasan kolam renang untuk dewasa."
        },
        {
            question: "Berapa kadar sewa untuk satu malam?",
            answer: "Kadar sewa ialah RM350 semalam. Jumlah bayaran dikira secara automatik apabila anda memilih tarikh tempahan."
        },
        {
            question: "Adakah tetamu boleh menggunakan kolam renang?",
            answer: "Ya, tetamu boleh menggunakan kolam renang yang terletak di kawasan homestay."
        },
        {
            question: "Apakah kemudahan yang disediakan dalam homestay?",
            answer: "Homestay kami dilengkapi TV, penghawa dingin di semua bilik, dapur lengkap, tempat letak kereta dan ruang serta peralatan BBQ."
        },
        {
            question: "Adakah aktiviti yang boleh dilakukan di sekitar homestay?",
            answer: "Terdapat pelbagai aktiviti di sekitar homestay termasuk lawatan ke sawah padi, aktiviti dalam kolam renang, aktiviti BBQ, serta lawatan ke tempat-tempat menarik berhampiran."
        },
        {
            question: "Bagaimana saya boleh menempah homestay?",
            answer: "Tempah terus di laman ini: pilih tarikh, isi maklumat anda dan bayar secara dalam talian. Jika anda perlukan bantuan, hubungi kami melalui WhatsApp di +6017-524 0056."
        }
    ];

    const [openIndex, setOpenIndex] = useState<number | null>(null);

    const toggleFaq = (index: number) => {
        setOpenIndex(openIndex === index ? null : index);
    };

    return (
        <section id="faq" className="py-16 px-4 sm:px-8 md:px-16 lg:px-24 bg-cream">
            <div className="max-w-3xl mx-auto">
                <div className="text-center mb-12">
                    <h2 className="text-4xl md:text-6xl font-playfair font-bold text-ink mb-4">Soalan Lazim</h2>
                    <p className="text-ink font-montserrat max-w-2xl mx-auto font-bold text-pretty">
                        Jawapan kepada pertanyaan yang sering ditanya mengenai Tuah Suci Homestay.
                    </p>
                </div>

                <div className="bg-white rounded-lg shadow-md overflow-hidden">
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

                <div className="mt-8 text-center">
                    <p className="text-ink-muted font-montserrat text-sm">
                        Mempunyai pertanyaan lain? Hubungi kami di <br/>{' '}
                        <a
                            href="tel:+60175240056"
                            className="text-brand font-semibold hover:text-ink transition-colors duration-200"
                        >
                            +6017-524 0056
                        </a>
                    </p>
                </div>
            </div>
        </section>
    );
} 