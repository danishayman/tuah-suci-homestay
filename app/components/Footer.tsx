import Link from "next/link";

export default function Footer() {
    const currentYear = new Date().getFullYear();

    return (
        <footer id="site-footer" className="bg-ink text-white py-8 sm:py-12 px-4 sm:px-8 md:px-16 lg:px-24">
            <div className="max-w-7xl mx-auto">
                {/* Mobile Footer Logo - Visible only on small screens */}
                <div className="text-center mb-8 sm:hidden">
                    <p className="font-playfair text-3xl font-bold text-gold mb-2">Tuah Suci</p>
                    <p className="font-montserrat text-xl text-white/90">Homestay</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
                    {/* Column 1: Logo and About */}
                    <div className="hidden sm:block">
                        <div className="mb-4">
                            <p className="font-playfair text-2xl font-bold text-gold mb-2">Tuah Suci</p>
                            <p className="font-montserrat text-lg text-white/90">Homestay</p>
                        </div>
                        <p className="text-white/80 text-sm mb-4 font-montserrat text-pretty">
                            Nikmati penginapan yang selesa dengan pemandangan indah di kawasan kampung. Sesuai untuk percutian keluarga dan kumpulan.
                        </p>
                    </div>

                    {/* Column 2: Quick Links */}
                    <div>
                        <h2 className="font-montserrat font-semibold text-lg mb-4 text-cream text-center sm:text-left">Pautan Pantas</h2>
                        <nav>
                            <ul className="flex flex-wrap justify-center sm:justify-start gap-3 sm:block sm:space-y-2 font-montserrat">
                                <li className="inline-block sm:block">
                                    <Link href="#gallery" className="text-white/80 hover:text-white text-sm transition-colors duration-200 py-3 px-3 sm:px-0 sm:py-1 block">
                                        Galeri
                                    </Link>
                                </li>
                                <li className="inline-block sm:block">
                                    <Link href="#facilities" className="text-white/80 hover:text-white text-sm transition-colors duration-200 py-3 px-3 sm:px-0 sm:py-1 block">
                                        Kemudahan
                                    </Link>
                                </li>
                                <li className="inline-block sm:block">
                                    <Link href="#location" className="text-white/80 hover:text-white text-sm transition-colors duration-200 py-3 px-3 sm:px-0 sm:py-1 block">
                                        Lokasi
                                    </Link>
                                </li>
                                <li className="inline-block sm:block">
                                    <Link href="#nearby" className="text-white/80 hover:text-white text-sm transition-colors duration-200 py-3 px-3 sm:px-0 sm:py-1 block">
                                        Kawasan Sekitar
                                    </Link>
                                </li>
                                <li className="inline-block sm:block">
                                    <Link href="#faq" className="text-white/80 hover:text-white text-sm transition-colors duration-200 py-3 px-3 sm:px-0 sm:py-1 block">
                                        Soalan Lazim
                                    </Link>
                                </li>
                            </ul>
                        </nav>
                    </div>

                    {/* Column 3: Contact */}
                    <div className="mt-4 sm:mt-0">
                        <h2 className="font-montserrat font-semibold text-lg mb-4 text-cream text-center sm:text-left">Hubungi Kami</h2>
                        <div className="space-y-4">
                            <div className="flex items-start space-x-3 justify-center sm:justify-start">
                                <div className="text-gold mt-1 flex-shrink-0">
                                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                    </svg>
                                </div>
                                <address className="text-white/80 text-sm not-italic font-montserrat">
                                    Tuah Suci Homestay<br />
                                    No 124<br />
                                    Kampung Teluk Jamat<br />
                                    06400 Pokok Sena<br />
                                    Kedah Darul Aman<br />
                                </address>
                            </div>

                            <div className="flex items-center space-x-3 justify-center sm:justify-start">
                                <div className="text-gold flex-shrink-0">
                                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                    </svg>
                                </div>
                                <Link href="tel:+60175240056" className="inline-block py-3 -my-3 text-white/80 hover:text-white text-sm transition-colors duration-200 font-montserrat">
                                    +6017-524 0056
                                </Link>
                            </div>

                            <div className="flex items-center space-x-3 justify-center sm:justify-start">
                                <div className="text-gold flex-shrink-0">
                                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                    </svg>
                                </div>
                                <Link href="mailto:mohdnazet1@gmail.com" className="inline-block py-3 -my-3 text-white/80 hover:text-white text-sm transition-colors duration-200 font-montserrat">
                                    mohdnazet1@gmail.com
                                </Link>
                            </div>
                        </div>

                        {/* Social Media Icons */}
                        <div className="mt-6 text-center sm:text-left">
                            <h3 className="font-montserrat text-sm font-semibold mb-3 text-cream">Ikuti Kami</h3>
                            <div className="flex gap-2 justify-center sm:justify-start sm:-ml-2">
                                <Link aria-label="Facebook" href="https://www.facebook.com/share/1Jd9jnZjX6/" target="_blank" rel="noopener noreferrer" className="p-2.5 text-white/80 hover:text-gold transition-colors duration-200">
                                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                                        <path d="M9 8h-3v4h3v12h5v-12h3.642l.358-4h-4v-1.667c0-.955.192-1.333 1.115-1.333h2.885v-5h-3.808c-3.596 0-5.192 1.583-5.192 4.615v3.385z" />
                                    </svg>
                                </Link>
                                <Link aria-label="Instagram" href="https://www.instagram.com/tuahsucihomestay" target="_blank" rel="noopener noreferrer" className="p-2.5 text-white/80 hover:text-gold transition-colors duration-200">
                                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                                        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                                    </svg>
                                </Link>
                                <Link aria-label="TikTok" href="https://www.tiktok.com/@tuahsucihomestay" target="_blank" rel="noopener noreferrer" className="p-2.5 text-white/80 hover:text-gold transition-colors duration-200">
                                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                                        <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>
                                    </svg>
                                </Link>
                                <Link aria-label="WhatsApp" href="https://wa.me/60175240056?text=Tuah%20Suci%20Homestay%20-%20Saya%20berminat%20untuk%20tempah%20homestay." target="_blank" rel="noopener noreferrer" className="p-2.5 text-white/80 hover:text-gold transition-colors duration-200">
                                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                                        <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
                                    </svg>
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Copyright */}
                <div className="mt-8 sm:mt-10 pt-6 border-t border-white/10 text-center">
                    <p className="text-white/60 text-xs font-montserrat">
                        © {currentYear} Tuah Suci Homestay. Hak Cipta Terpelihara.
                    </p>
                    <p className="text-white/70 text-xs font-montserrat mt-2">
                        Created by{' '}
                        <Link 
                            href="https://danishaiman.com" 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="text-gold hover:text-white transition-colors duration-200"
                        >
                            danishayman
                        </Link>
                    </p>
                </div>
            </div>
        </footer>
    );
} 