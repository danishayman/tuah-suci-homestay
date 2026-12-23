import { DEPOSIT_CENTS, DEPOSIT_FLAT_NIGHTS, MAX_GUESTS, formatRM, type Pricing } from '../lib/pricing';
import type { policyLinks } from '../lib/policyLinks';

type Section = [heading: string, text: string];
type Policy = Record<'ms' | 'en', Section[]>;
const deposit = formatRM(DEPOSIT_CENTS);

export function policiesFor(pricing: Pricing): Record<typeof policyLinks[number]['href'], Policy> {
    const price = formatRM(pricing.nightlyRate);
    const special = pricing.specialRates.length > 0;
    return {
    '/terms-and-conditions': {
        ms: [
            ['Tentang terma ini',
                'Tuah Suci Enterprise mengendalikan Tuah Suci Homestay. Dengan membuat tempahan, anda bersetuju dengan terma ini bagi pihak semua tetamu dalam kumpulan anda.'],
            ['Tempahan dan bayaran',
                `Harga ialah ${price} semalam untuk satu rumah.${special ? ' Harga berbeza dikenakan pada tarikh tertentu dan dipaparkan sebelum anda membayar.' : ''} Tempahan disahkan selepas kami menerima deposit. Deposit ialah ${deposit} untuk 1 hingga ${DEPOSIT_FLAT_NIGHTS} malam, dengan tambahan ${deposit} bagi setiap malam seterusnya, dan ditolak daripada jumlah harga. Baki perlu dijelaskan sebelum kunci diserahkan pada hari daftar masuk.`],
            ['Pembatalan',
                'Deposit tidak akan dikembalikan jika anda membatalkan tempahan. Pertukaran tarikh bergantung pada kekosongan dan perlu disahkan oleh kami. Baca Refund policy untuk maklumat lanjut.'],
            ['Daftar masuk dan daftar keluar',
                'Daftar masuk bermula pada 3.00 petang. Daftar keluar sebelum 12.00 tengah hari. Kami mungkin meminta kad pengenalan untuk mengesahkan identiti semasa daftar masuk.'],
            ['Bilangan tetamu',
                `Maksimum ${MAX_GUESTS} orang tetamu bagi setiap tempahan.`],
            ['Peraturan rumah',
                'Dilarang merokok. Haiwan peliharaan tidak dibenarkan. Parti dan majlis dibenarkan, tetapi hubungi kami melalui WhatsApp terlebih dahulu untuk berbincang.'],
            ['Keselamatan kolam',
                'Penggunaan kolam renang adalah atas risiko anda sendiri. Ibu bapa atau penjaga mesti sentiasa mengawasi kanak-kanak di kawasan kolam.'],
            ['Kerosakan',
                'Anda bertanggungjawab atas kerosakan atau kehilangan yang disebabkan oleh kumpulan anda. Caj bergantung pada kerosakan yang berlaku. Beritahu kami dengan segera jika ada barang yang rosak.'],
            ['Undang-undang',
                'Terma ini tertakluk kepada undang-undang Malaysia dan tidak mengehadkan hak anda yang dilindungi oleh undang-undang.'],
        ],
        en: [
            ['About these terms',
                'Tuah Suci Enterprise operates Tuah Suci Homestay. By making a booking, you accept these terms on behalf of everyone in your group.'],
            ['Booking and payment',
                `The price is ${price} per night for the whole house.${special ? ' Different rates apply on some dates and are shown before you pay.' : ''} Your booking is confirmed once we receive your deposit. The deposit is ${deposit} for 1 to ${DEPOSIT_FLAT_NIGHTS} nights, plus ${deposit} for each additional night, and counts towards the total price. The balance must be paid before we hand over the keys on check-in day.`],
            ['Cancellations',
                'Your deposit is non-refundable if you cancel. Date changes depend on availability and require our confirmation. See our Refund Policy for details.'],
            ['Check-in and check-out',
                'Check-in starts at 3.00 pm. Check-out is by 12.00 noon. We may ask for an identity card to verify your identity at check-in.'],
            ['Number of guests',
                `Each booking is limited to ${MAX_GUESTS} guests.`],
            ['House rules',
                'No smoking. No pets. Parties and events are allowed, but WhatsApp us first to discuss your plans.'],
            ['Pool safety',
                'You use the swimming pool at your own risk. Parents or guardians must supervise children in the pool area at all times.'],
            ['Damage',
                'You are responsible for damage or loss caused by your group. Charges depend on the damage. Tell us promptly if anything is broken.'],
            ['Governing law',
                'These terms are governed by the laws of Malaysia and do not limit any rights the law gives you.'],
        ],
    },
    '/refund-policy': {
        ms: [
            ['Jika anda membatalkan tempahan',
                `Deposit tidak akan dikembalikan jika anda membatalkan tempahan. Deposit ialah ${deposit} untuk 1 hingga ${DEPOSIT_FLAT_NIGHTS} malam, dengan tambahan ${deposit} bagi setiap malam seterusnya. Deposit ditolak daripada jumlah harga penginapan.`],
            ['Pembatalan atau pertukaran tarikh',
                'Hubungi kami melalui WhatsApp dengan nama dan tarikh penginapan. Pertukaran tarikh bergantung pada kekosongan dan perlu disahkan oleh kami. Jika anda sudah membayar baki, hubungi kami untuk menyemak bayaran tersebut.'],
            ['Jika bayaran diterima selepas tempoh pegangan',
                'Jika kami menerima bayaran tetapi tarikh anda sudah ditempah oleh tetamu lain, kami akan memulangkan bayaran tersebut melalui CHIP. Jika anda dicaj dua kali atau status bayaran tidak jelas, berikan tarikh penginapan dan nombor rujukan transaksi untuk semakan. Jangan hantar PIN atau kod pengesahan bank.'],
        ],
        en: [
            ['If you cancel',
                `Your deposit is non-refundable if you cancel. The deposit is ${deposit} for 1 to ${DEPOSIT_FLAT_NIGHTS} nights, plus ${deposit} for each additional night. It counts towards the total price of your stay.`],
            ['Cancellations and date changes',
                'WhatsApp us with your name and stay dates. Date changes depend on availability and require our confirmation. If you have already paid the balance, contact us so we can review that payment.'],
            ['Payments received after a hold expires',
                'If we receive your payment after another guest has booked your dates, we will refund that payment through CHIP. For duplicate charges or unclear payment status, send us your stay dates and transaction reference so we can investigate. Never send your PIN or bank verification codes.'],
        ],
    },
    '/shipping-policy': {
        ms: [
            ['Pengesahan secara elektronik',
                'Kami menyediakan penginapan sahaja. Tiada barang fizikal yang dihantar dan tiada caj penghantaran.'],
            ['Selepas pembayaran',
                'Selepas deposit disahkan dan tarikh anda ditempah, semak status pada halaman tempahan. Kami menghantar pengesahan, invois dan resit deposit ke alamat e-mel yang anda berikan. Selepas baki dibayar, kami menghantar resit akhir melalui e-mel.'],
            ['Jika e-mel belum diterima',
                'Semak folder spam dan status tempahan sebelum membuat bayaran sekali lagi. Jika anda masih memerlukan bantuan, hubungi kami dengan nama dan tarikh penginapan.'],
        ],
        en: [
            ['Electronic delivery',
                'We provide accommodation only. We ship no physical goods and charge no shipping fees.'],
            ['After payment',
                'Once we verify your deposit and secure your dates, you can check your booking status online. We send the confirmation, invoice and deposit receipt to the email address you provided. We email your final receipt after you pay the balance.'],
            ['Missing an email?',
                'Check your spam folder and booking status before paying again. If you still need help, contact us with your name and stay dates.'],
        ],
    },
    '/privacy-policy': {
        ms: [
            ['Maklumat yang kami terima',
                'Tuah Suci Enterprise menguruskan tempahan Tuah Suci Homestay. Kami meminta nama, nombor telefon, nombor kad pengenalan (IC), tarikh penginapan dan bilangan tetamu untuk melengkapkan tempahan dalam talian. Alamat e-mel adalah pilihan. Kami juga menerima status dan rujukan bayaran daripada CHIP.'],
            ['Cara kami menggunakan maklumat anda',
                'Kami menyemak kekosongan, mengurus tempahan, mengesahkan identiti semasa daftar masuk, memproses bayaran dan bayaran balik, serta menghantar peringatan, invois dan resit. Kami juga menggunakan rekod ini untuk menjawab pertanyaan dan mengurus akaun.'],
            ['Siapa yang menerima maklumat',
                'Kami menggunakan Vercel untuk pengehosan, Supabase untuk rekod tempahan, CHIP untuk bayaran, Google Calendar untuk jadual penginapan, Resend, ImprovMX dan Gmail untuk e-mel dan Telegram untuk pemberitahuan kepada pengendali. Pengendali menerima salinan pengesahan dan resit. Jika anda menghubungi kami melalui WhatsApp, perbualan anda diproses melalui perkhidmatan tersebut. Penyedia ini mungkin memproses data di luar Malaysia.'],
            ['Kuki dan analitik',
                'Kami menggunakan kuki sementara untuk membolehkan anda menyambung tempahan yang belum dibayar dalam pelayar yang sama. Kami menggunakan Vercel Web Analytics untuk memahami penggunaan halaman utama.'],
            ['Pilihan dan pembetulan',
                'Untuk meminta akses kepada data anda, membetulkan maklumat, mengehadkan penggunaannya atau menarik balik persetujuan, hubungi kami di bawah. Sesetengah permintaan mungkin menjejaskan keupayaan kami mengurus tempahan. Kami mungkin perlu menyimpan rekod tertentu untuk tujuan perakaunan atau undang-undang.'],
        ],
        en: [
            ['Information we receive',
                'Tuah Suci Enterprise manages bookings for Tuah Suci Homestay. We ask for your name, phone number, identity card (IC) number, stay dates and guest count to complete an online booking. Email is optional. We also receive payment status and transaction references from CHIP.'],
            ['How we use your information',
                'We check availability, manage reservations, verify identity at check-in, process payments and refunds, and send reminders, invoices and receipts. We also use these records to answer enquiries and keep accounts.'],
            ['Who receives information',
                'We use Vercel for hosting, Supabase for booking records, CHIP for payments, Google Calendar for scheduling, Resend, ImprovMX and Gmail for email and Telegram for host alerts. The host receives copies of confirmations and receipts. If you contact us on WhatsApp, that service processes your conversation. These providers may process data outside Malaysia.'],
            ['Cookies and analytics',
                'A temporary cookie lets you resume an unpaid reservation in the same browser. We use Vercel Web Analytics to understand how visitors use our homepage.'],
            ['Your choices and corrections',
                'Contact us below to request access to your data, correct it, limit its use or withdraw consent. Some requests may affect our ability to manage your stay. We may need to retain certain records for accounting or legal purposes.'],
        ],
    },
};
}
