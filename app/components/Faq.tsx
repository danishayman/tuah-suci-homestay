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
            question: "Bagaimana cara membuat tempahan?",
            answer: "Pilih Tempah Sekarang, tetapkan tarikh check-in dan check-out, kemudian lengkapkan maklumat tetamu. Tempahan disahkan selepas kami menerima bayaran deposit. Jika anda perlukan bantuan, hubungi kami melalui WhatsApp di +60 17-524 0056.",
        },
        {
            question: "Adakah saya perlu membayar jumlah penuh semasa menempah?",
            answer: "Tidak. Deposit ialah RM50 untuk penginapan 1 hingga 3 malam. Mulai malam keempat, deposit bertambah RM50 bagi setiap malam tambahan. Kami akan menolak deposit daripada jumlah bayaran. Baki boleh dibayar secara online bila-bila masa selepas tempahan disahkan, atau pada hari check-in sebelum mengambil kunci.",
        },
        {
            question: "Adakah deposit dikembalikan jika saya membatalkan tempahan?",
            answer: "Deposit tidak akan dikembalikan jika tempahan dibatalkan. Untuk menukar tarikh, hubungi kami melalui WhatsApp supaya kami boleh menyemak tarikh yang tersedia.",
        },
        {
            question: "Adakah homestay ini sesuai untuk keluarga dengan anak kecil?",
            answer: "Ya. Terdapat ruang untuk anak-anak bermain dan kolam renang untuk kanak-kanak serta orang dewasa. Ibu bapa atau penjaga perlu sentiasa mengawasi anak-anak di kawasan kolam.",
        },
        {
            question: "Adakah kolam renang dikongsi dengan tetamu lain?",
            answer: "Tidak. Sepanjang penginapan, seluruh rumah dan kolam renang dikhaskan untuk anda dan tetamu dalam tempahan anda.",
        },
        {
            question: "Apakah aktiviti dan tempat menarik yang berdekatan?",
            answer: "Anda boleh berenang, mengadakan BBQ atau menikmati pemandangan sawah. Perjalanan dengan kereta ke Muzium Padi mengambil masa kira-kira 15 minit. Menara Alor Setar, Pekan Rabu dan Masjid Zahir pula sekitar 25 minit dari homestay.",
        },
        {
            question: "Bolehkah saya mengadakan majlis kecil di homestay?",
            answer: "Ya. Sila hubungi kami melalui WhatsApp terlebih dahulu untuk membincangkan majlis anda.",
        },
    ];

    const [openIndex, setOpenIndex] = useState<number | null>(null);

    const toggleFaq = (index: number) => {
        setOpenIndex(openIndex === index ? null : index);
    };

    return (
        <section id="soalan" aria-labelledby="soalan-heading" className="scroll-mt-20 border-t border-line py-9">
            <h2 id="soalan-heading" className="font-playfair text-2xl font-extrabold text-ink sm:text-[28px]">Soalan Lazim (FAQ)</h2>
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
