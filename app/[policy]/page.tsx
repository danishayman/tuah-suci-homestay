import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BUSINESS, whatsAppUrl } from '../lib/business';
import { policyLinks } from '../lib/policyLinks';
import { getDisplayPricing } from '../lib/prices';
import { policiesFor } from './content';

type Props = { params: Promise<{ policy: string }> };

export const dynamicParams = false;
// Rebuilt when a price changes on the admin page, and hourly in case the prices could not be loaded.
export const revalidate = 3600;

export function generateStaticParams() {
    return policyLinks.map(({ href }) => ({ policy: href.slice(1) }));
}

async function getPolicy({ params }: Props) {
    const { policy } = await params;
    const link = policyLinks.find(({ href }) => href === '/' + policy);
    if (!link) notFound();
    return { ...link, content: policiesFor(await getDisplayPricing())[link.href] };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
    const { label, english, href, content } = await getPolicy(props);
    const title = `${label} / ${english} | ${BUSINESS.tradingName}`;
    const description = content.ms[0][1];
    return {
        title, description, alternates: { canonical: href },
        openGraph: { title, description, url: href },
        twitter: { card: 'summary', title, description },
    };
}

const linkStyle = 'font-semibold text-brand underline underline-offset-4 hover:text-brand-deep';

export default async function PolicyPage(props: Props) {
    const { label, english, content, href } = await getPolicy(props);
    return (
        <main className="mx-auto max-w-3xl px-5 pb-16 sm:px-10">
            <header className="flex items-center justify-between gap-4 border-b border-line py-6 text-sm">
                <Link href="/" className="font-bold text-brand">← {BUSINESS.tradingName}</Link>
                <a href="#english" lang="en" className={linkStyle}>English ↓</a>
            </header>
            {(['ms', 'en'] as const).map(lang => {
                const Heading = lang === 'ms' ? 'h1' : 'h2';
                const Subheading = lang === 'ms' ? 'h2' : 'h3';
                return (
                    <section lang={lang} id={lang === 'ms' ? 'bm' : 'english'} key={lang} className="border-b border-line py-10">
                        <Heading className="font-playfair text-3xl font-bold text-brand-deep sm:text-4xl">
                            {lang === 'ms' ? label : english}
                        </Heading>
                        {content[lang].map(([heading, text]) => (
                            <div key={heading} className="mt-7">
                                <Subheading className="text-lg font-bold">{heading}</Subheading>
                                <p className="mt-2 leading-7 text-ink-muted">{text}</p>
                            </div>
                        ))}
                        <a href="#contact" className={`mt-6 inline-block ${linkStyle}`}>{lang === 'ms' ? 'Hubungi kami' : 'Contact us'} ↓</a>
                    </section>
                );
            })}
            <address id="contact" className="my-8 rounded-2xl bg-cream p-6 text-sm not-italic leading-7">
                <strong>{BUSINESS.legalName}</strong> · {BUSINESS.registrationNo}<br />
                {BUSINESS.addressLines.join(', ')}, Malaysia<br />
                <a className={linkStyle} href={whatsAppUrl}>WhatsApp {BUSINESS.phone}</a><br />
                <a className={`break-all ${linkStyle}`} href={`mailto:${BUSINESS.supportEmail}`}>{BUSINESS.supportEmail}</a>
            </address>
            <nav aria-label="Dasar tempahan" className="flex flex-wrap gap-5 text-sm">
                {policyLinks.filter(link => link.href !== href).map(link => (
                    <Link className={linkStyle} key={link.href} href={link.href}>{link.label}</Link>
                ))}
                <a className={linkStyle} href="#bm">Bahasa Melayu ↑</a>
            </nav>
        </main>
    );
}
