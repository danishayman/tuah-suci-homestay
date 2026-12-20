import { BUSINESS } from '@/app/lib/business';
import type { DocumentView, Field, Label } from '@/app/lib/documents';

// One invoice or receipt as an A4 sheet: framed on screen, edge to edge when printed.
// Same content and order as the PDF (app/lib/receipt-pdf.tsx).

function En({ children }: { children: React.ReactNode }) {
    return <span className="block text-[11px] leading-tight text-ink-faint">{children}</span>;
}

function SectionLabel({ label }: { label: Label }) {
    return (
        <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted mb-2">
            {label.ms} <span className="font-normal text-ink-faint">/ {label.en}</span>
        </h2>
    );
}

function FieldRows({ fields }: { fields: Field[] }) {
    return (
        <dl className="divide-y divide-[#EFE9DA]">
            {fields.map((field) => (
                <div key={field.label.en} className="flex justify-between gap-4 py-1.5">
                    <dt className="text-sm text-ink-muted shrink-0">
                        {field.label.ms}
                        <En>{field.label.en}</En>
                    </dt>
                    <dd className={`text-sm text-right break-all ${field.strong ? 'font-bold' : ''}`}>{field.value}</dd>
                </div>
            ))}
        </dl>
    );
}

export default function DocumentSheet({ doc }: { doc: DocumentView }) {
    const tone = doc.status.paid ? 'text-success border-success' : 'text-warning border-warning';
    return (
        <article className="document-sheet bg-white text-ink font-montserrat w-full max-w-[210mm] mx-auto shadow-xl rounded-sm px-6 py-8 sm:px-12 sm:py-12 print:shadow-none print:rounded-none print:p-0 print:max-w-none">
            <header className="flex flex-col-reverse gap-6 sm:flex-row sm:justify-between print:flex-row">
                <div className="text-sm text-ink-muted leading-relaxed">
                    <p className="font-playfair text-2xl font-bold text-ink mb-1">{BUSINESS.tradingName}</p>
                    <p className="font-bold text-ink">{BUSINESS.legalName}</p>
                    <p>No. SSM: {BUSINESS.registrationNo}</p>
                    {BUSINESS.addressLines.map((line) => (
                        <p key={line}>{line}</p>
                    ))}
                    <p>Tel/WhatsApp: {BUSINESS.phone}</p>
                </div>
                <div className="sm:text-right print:text-right">
                    <h1 className="text-3xl font-bold tracking-[0.12em]">{doc.title.ms}</h1>
                    <p className="text-xs tracking-[0.2em] text-ink-faint">{doc.title.en}</p>
                    <p className="text-sm font-bold mt-1">{doc.number}</p>
                    <p className={`inline-block mt-3 border-[1.5px] rounded px-2.5 py-1 text-xs font-bold leading-tight ${tone}`}>
                        {doc.status.label.ms}
                        <span className="block font-normal text-[10px]">{doc.status.label.en}</span>
                    </p>
                </div>
            </header>

            <div className="h-0.5 bg-gold my-6" />

            <section className="grid gap-6 sm:grid-cols-2 print:grid-cols-2">
                <div>
                    <SectionLabel label={doc.partyLabel} />
                    <p className="font-bold text-lg">{doc.party.name}</p>
                    <p className="text-sm text-ink-muted break-all">{doc.party.email}</p>
                    <p className="text-sm text-ink-muted">{doc.party.phone}</p>
                </div>
                <FieldRows fields={doc.meta} />
            </section>

            <dl className="grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 gap-4 bg-[#F8F4EA] rounded-md px-4 py-3 mt-6">
                {doc.stay.map((field) => (
                    <div key={field.label.en}>
                        <dt className="text-[11px] text-ink-faint">
                            {field.label.ms} / {field.label.en}
                        </dt>
                        <dd className="font-bold">{field.value}</dd>
                    </div>
                ))}
            </dl>

            <table className="w-full mt-6 text-sm">
                <thead>
                    <tr className="border-b border-ink text-left text-xs text-ink-muted">
                        <th className="pb-2 pr-2 font-bold">Perkara<En>Description</En></th>
                        <th className="pb-2 px-2 font-bold text-right">Kuantiti<En>Qty</En></th>
                        <th className="pb-2 px-2 font-bold text-right hidden sm:table-cell print:table-cell">Harga seunit<En>Unit price</En></th>
                        <th className="pb-2 pl-2 font-bold text-right">Amaun<En>Amount</En></th>
                    </tr>
                </thead>
                <tbody>
                    {doc.items.map((item) => (
                        <tr key={item.description.en} className="border-b border-[#E3DCCB] align-top">
                            <td className="py-2.5 pr-2">
                                <span className="font-bold">{item.description.ms}</span>{' '}
                                <span className="text-ink-faint">/ {item.description.en}</span>
                                <span className="block text-xs text-ink-muted mt-0.5">{item.detail}</span>
                            </td>
                            <td className="py-2.5 px-2 text-right whitespace-nowrap">{item.quantity}</td>
                            <td className="py-2.5 px-2 text-right whitespace-nowrap hidden sm:table-cell print:table-cell">{item.unitPrice}</td>
                            <td className="py-2.5 pl-2 text-right whitespace-nowrap">{item.amount}</td>
                        </tr>
                    ))}
                </tbody>
                <tfoot>
                    {doc.totals.map((field) => (
                        <tr key={field.label.en}>
                            <td colSpan={4} className="pt-3 text-right">
                                <span className="text-ink-muted mr-4">
                                    {field.label.ms} / {field.label.en}
                                </span>
                                <span className="text-lg font-bold whitespace-nowrap">{field.value}</span>
                            </td>
                        </tr>
                    ))}
                </tfoot>
            </table>

            <section className="grid gap-6 sm:grid-cols-[1fr_17rem] print:grid-cols-[1fr_17rem] mt-8 break-inside-avoid">
                <div>
                    <SectionLabel label={doc.paymentsLabel} />
                    {doc.payments.length === 0 ? (
                        <p className="text-sm text-ink-muted">Tiada bayaran lagi. / No payments yet.</p>
                    ) : (
                        <table className="w-full text-sm">
                            <tbody>
                                {doc.payments.map((payment) => (
                                    <tr key={payment.receiptNo} className="border-b border-[#E3DCCB]">
                                        <td className="py-1.5 pr-2 whitespace-nowrap">{payment.receiptNo}</td>
                                        <td className="py-1.5 pr-2 text-ink-muted">
                                            {payment.date} - {payment.description}
                                        </td>
                                        <td className="py-1.5 text-right whitespace-nowrap">{payment.amount}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
                <div className="border border-[#E3DCCB] rounded-md p-3">
                    <SectionLabel label={doc.summaryLabel} />
                    <FieldRows fields={doc.summary} />
                </div>
            </section>

            <footer className="border-t border-[#E3DCCB] mt-8 pt-4 space-y-1 text-xs text-ink-muted break-inside-avoid">
                {doc.notes.map((note) => (
                    <p key={note}>{note}</p>
                ))}
            </footer>
        </article>
    );
}
