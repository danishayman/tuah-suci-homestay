// Facts and photos the homepage sections share. Prices and deposit rules live in pricing.ts.

export const PHONE_DISPLAY = '+6017-524 0056';
export const PHONE_TEL = 'tel:+60175240056';
export const WHATSAPP_URL =
    'https://wa.me/60175240056?text=Hai%2C%20saya%20nak%20tanya%20tentang%20tempahan%20Tuah%20Suci%20Homestay.';

export type Photo = { src: string; alt: string; width: number; height: number };

/** Every photo of the house, in the order the gallery shows them. The first is the cover. */
export const PHOTOS: Photo[] = [
    { src: '/hero-image.jpg', alt: 'Rumah Tuah Suci Homestay dari luar, dengan anjung dan tiang putih', width: 2688, height: 1512 },
    { src: '/facilities/kolam.jpg', alt: 'Kolam renang private di tepi rumah', width: 960, height: 540 },
    { src: '/gallery/image1.jpg', alt: 'Ruang tamu luas dan selesa', width: 1512, height: 2688 },
    { src: '/gallery/image4.jpg', alt: 'Bilik tidur utama, katil queen dan aircond', width: 1512, height: 2688 },
    { src: '/gallery/image2.jpg', alt: 'Dapur lengkap dengan peti ais', width: 1512, height: 2688 },
    { src: '/gallery/image5.jpg', alt: 'Kolam renang private yang tenang', width: 1512, height: 2688 },
    { src: '/gallery/image3.jpg', alt: 'Ruang tamu dengan TV', width: 1512, height: 2688 },
    { src: '/gallery/image6.jpg', alt: 'Ruang makan keluarga', width: 1512, height: 2688 },
    { src: '/gallery/image7.jpg', alt: 'Bilik tidur kedua, katil queen dan aircond', width: 1512, height: 2688 },
    { src: '/gallery/image8.jpg', alt: 'Bilik tidur ketiga, tilam single dan aircond', width: 1512, height: 2688 },
    { src: '/facilities/santai.jpg', alt: 'Ruang santai luar menghadap kolam', width: 960, height: 540 },
    { src: '/facilities/bbq.jpg', alt: 'Ruang BBQ dengan meja untuk keluarga', width: 1512, height: 2688 },
    { src: '/facilities/dapur.jpg', alt: 'Dapur dan kabinet', width: 2688, height: 1512 },
    { src: '/facilities/padi.jpg', alt: 'Sawah padi di sekeliling homestay', width: 1280, height: 1280 },
];
