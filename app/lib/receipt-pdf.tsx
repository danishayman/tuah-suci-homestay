// The A4 PDF of an invoice or receipt. SERVER ONLY.
// Uses the PDF's built-in Helvetica, so nothing is downloaded when a PDF is made.
import { Document, Font, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer';
import type { Styles } from '@react-pdf/renderer';
import { BUSINESS } from './business';
import type { DocumentView, Field, Label } from './documents';

// Never break words with a hyphen: names, numbers and references must stay whole.
Font.registerHyphenationCallback((word) => [word]);

const INK = '#183B4E';
const MUTED = '#4D6270';
const FAINT = '#7F909B';
const GOLD = '#DDA853';
const LINE = '#E3DCCB';
const CREAM = '#F8F4EA';
const PAID = '#2D6A4F';
const DUE = '#8C5A0F';

const styles = StyleSheet.create({
    page: { paddingTop: 36, paddingBottom: 56, paddingHorizontal: 40, fontFamily: 'Helvetica', fontSize: 9, color: INK },
    header: { flexDirection: 'row', justifyContent: 'space-between' },
    brand: { fontFamily: 'Helvetica-Bold', fontSize: 16, marginBottom: 4 },
    business: { fontSize: 8.5, color: MUTED, lineHeight: 1.45 },
    businessStrong: { fontFamily: 'Helvetica-Bold', color: INK },
    titleBlock: { alignItems: 'flex-end' },
    title: { fontFamily: 'Helvetica-Bold', fontSize: 22, letterSpacing: 2 },
    titleEn: { fontSize: 9, color: FAINT, letterSpacing: 2, marginTop: 2 },
    badge: { marginTop: 10, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 3, borderWidth: 1.2 },
    badgeText: { fontFamily: 'Helvetica-Bold', fontSize: 8, textAlign: 'center' },
    badgeEn: { fontSize: 6.5, textAlign: 'center', marginTop: 1 },
    rule: { height: 2, backgroundColor: GOLD, marginTop: 16, marginBottom: 16 },
    columns: { flexDirection: 'row', justifyContent: 'space-between', gap: 24 },
    column: { flex: 1 },
    sectionLabel: { fontFamily: 'Helvetica-Bold', fontSize: 7.5, color: MUTED, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 5 },
    sectionLabelEn: { fontFamily: 'Helvetica', color: FAINT },
    partyName: { fontFamily: 'Helvetica-Bold', fontSize: 11, marginBottom: 3 },
    partyLine: { color: MUTED, marginBottom: 1.5 },
    metaRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2.5 },
    metaLabel: { color: MUTED },
    metaLabelEn: { color: FAINT, fontSize: 7 },
    metaValue: { textAlign: 'right', maxWidth: 170 },
    strong: { fontFamily: 'Helvetica-Bold' },
    stay: { flexDirection: 'row', backgroundColor: CREAM, borderRadius: 4, marginTop: 18, paddingVertical: 10, paddingHorizontal: 12 },
    stayCell: { flex: 1 },
    stayValue: { fontFamily: 'Helvetica-Bold', fontSize: 10, marginTop: 2 },
    table: { marginTop: 18 },
    tableHead: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: INK, paddingBottom: 5 },
    tableRow: { flexDirection: 'row', borderBottomWidth: 0.6, borderBottomColor: LINE, paddingVertical: 7 },
    colDescription: { flex: 1, paddingRight: 8 },
    colQuantity: { width: 62, textAlign: 'right' },
    colUnit: { width: 78, textAlign: 'right' },
    colAmount: { width: 82, textAlign: 'right' },
    headText: { fontFamily: 'Helvetica-Bold', fontSize: 7.5, color: MUTED },
    headTextEn: { fontSize: 6.5, color: FAINT },
    itemDetail: { color: MUTED, fontSize: 8, marginTop: 2 },
    totalRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingTop: 7 },
    totalLabel: { width: 160, textAlign: 'right', paddingRight: 12, color: MUTED },
    totalValue: { width: 82, textAlign: 'right', fontFamily: 'Helvetica-Bold', fontSize: 11 },
    lower: { flexDirection: 'row', gap: 24, marginTop: 22 },
    paymentRow: { flexDirection: 'row', borderBottomWidth: 0.6, borderBottomColor: LINE, paddingVertical: 4 },
    summaryBox: { width: 220, borderWidth: 1, borderColor: LINE, borderRadius: 4, padding: 10 },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
    notes: { marginTop: 24, borderTopWidth: 0.6, borderTopColor: LINE, paddingTop: 10 },
    note: { color: MUTED, fontSize: 8, marginBottom: 3, lineHeight: 1.4 },
    footer: { position: 'absolute', bottom: 24, left: 40, right: 40, flexDirection: 'row', justifyContent: 'space-between', fontSize: 7, color: FAINT },
});

type TextStyle = Styles[string] | Styles[string][];

function BilingualLabel({ label, style, enStyle }: { label: Label; style?: TextStyle; enStyle?: TextStyle }) {
    return (
        <Text style={style}>
            {label.ms}
            {'\n'}
            <Text style={enStyle}>{label.en}</Text>
        </Text>
    );
}

function MetaRow({ field }: { field: Field }) {
    return (
        <View style={styles.metaRow}>
            <BilingualLabel label={field.label} style={styles.metaLabel} enStyle={styles.metaLabelEn} />
            <Text style={field.strong ? [styles.metaValue, styles.strong] : styles.metaValue}>{field.value}</Text>
        </View>
    );
}

function SectionLabel({ label }: { label: Label }) {
    return (
        <Text style={styles.sectionLabel}>
            {label.ms} <Text style={styles.sectionLabelEn}>/ {label.en}</Text>
        </Text>
    );
}

export function DocumentPdf({ doc }: { doc: DocumentView }) {
    const tone = doc.status.paid ? PAID : DUE;
    return (
        <Document title={`${doc.title.ms} ${doc.number} - ${BUSINESS.tradingName}`} author={BUSINESS.legalName} creator={BUSINESS.tradingName}>
            <Page size="A4" style={styles.page}>
                <View style={styles.header}>
                    <View>
                        <Text style={styles.brand}>{BUSINESS.tradingName}</Text>
                        <Text style={styles.business}>
                            <Text style={styles.businessStrong}>{BUSINESS.legalName}</Text>
                            {`\nNo. SSM: ${BUSINESS.registrationNo}\n${BUSINESS.addressLines.join('\n')}\nTel/WhatsApp: ${BUSINESS.phone}`}
                        </Text>
                    </View>
                    <View style={styles.titleBlock}>
                        <Text style={styles.title}>{doc.title.ms}</Text>
                        <Text style={styles.titleEn}>{doc.title.en}</Text>
                        <View style={[styles.badge, { borderColor: tone }]}>
                            <Text style={[styles.badgeText, { color: tone }]}>{doc.status.label.ms}</Text>
                            <Text style={[styles.badgeEn, { color: tone }]}>{doc.status.label.en}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.rule} />

                <View style={styles.columns}>
                    <View style={styles.column}>
                        <SectionLabel label={doc.partyLabel} />
                        <Text style={styles.partyName}>{doc.party.name}</Text>
                        <Text style={styles.partyLine}>{doc.party.email}</Text>
                        <Text style={styles.partyLine}>{doc.party.phone}</Text>
                    </View>
                    <View style={styles.column}>
                        {doc.meta.map((field) => (
                            <MetaRow key={field.label.en} field={field} />
                        ))}
                    </View>
                </View>

                <View style={styles.stay}>
                    {doc.stay.map((field) => (
                        <View key={field.label.en} style={styles.stayCell}>
                            <Text style={styles.metaLabelEn}>
                                {field.label.ms} / {field.label.en}
                            </Text>
                            <Text style={styles.stayValue}>{field.value}</Text>
                        </View>
                    ))}
                </View>

                <View style={styles.table}>
                    <View style={styles.tableHead}>
                        <BilingualLabel label={{ ms: 'Perkara', en: 'Description' }} style={[styles.colDescription, styles.headText]} enStyle={styles.headTextEn} />
                        <BilingualLabel label={{ ms: 'Kuantiti', en: 'Qty' }} style={[styles.colQuantity, styles.headText]} enStyle={styles.headTextEn} />
                        <BilingualLabel label={{ ms: 'Harga seunit', en: 'Unit price' }} style={[styles.colUnit, styles.headText]} enStyle={styles.headTextEn} />
                        <BilingualLabel label={{ ms: 'Amaun', en: 'Amount' }} style={[styles.colAmount, styles.headText]} enStyle={styles.headTextEn} />
                    </View>
                    {doc.items.map((item) => (
                        <View key={item.description.en} style={styles.tableRow}>
                            <View style={styles.colDescription}>
                                <Text style={styles.strong}>
                                    {item.description.ms} <Text style={{ fontFamily: 'Helvetica', color: FAINT }}>/ {item.description.en}</Text>
                                </Text>
                                <Text style={styles.itemDetail}>{item.detail}</Text>
                            </View>
                            <Text style={styles.colQuantity}>{item.quantity}</Text>
                            <Text style={styles.colUnit}>{item.unitPrice}</Text>
                            <Text style={styles.colAmount}>{item.amount}</Text>
                        </View>
                    ))}
                    {doc.totals.map((field) => (
                        <View key={field.label.en} style={styles.totalRow}>
                            <Text style={styles.totalLabel}>
                                {field.label.ms} / {field.label.en}
                            </Text>
                            <Text style={styles.totalValue}>{field.value}</Text>
                        </View>
                    ))}
                </View>

                <View style={styles.lower} wrap={false}>
                    <View style={styles.column}>
                        <SectionLabel label={doc.paymentsLabel} />
                        {doc.payments.length === 0 ? (
                            <Text style={styles.note}>Tiada bayaran lagi. / No payments yet.</Text>
                        ) : (
                            doc.payments.map((payment) => (
                                <View key={payment.receiptNo} style={styles.paymentRow}>
                                    <Text style={{ width: 82 }}>{payment.receiptNo}</Text>
                                    <Text style={{ width: 66, color: MUTED }}>{payment.date}</Text>
                                    <Text style={{ flex: 1, color: MUTED }}>{payment.description}</Text>
                                    <Text style={{ width: 62, textAlign: 'right' }}>{payment.amount}</Text>
                                </View>
                            ))
                        )}
                    </View>
                    <View style={styles.summaryBox}>
                        <SectionLabel label={doc.summaryLabel} />
                        {doc.summary.map((field) => (
                            <View key={field.label.en} style={styles.summaryRow}>
                                <Text style={styles.metaLabel}>
                                    {field.label.ms} <Text style={styles.metaLabelEn}>/ {field.label.en}</Text>
                                </Text>
                                <Text style={field.strong ? styles.strong : undefined}>{field.value}</Text>
                            </View>
                        ))}
                    </View>
                </View>

                <View style={styles.notes} wrap={false}>
                    {doc.notes.map((note) => (
                        <Text key={note} style={styles.note}>
                            {note}
                        </Text>
                    ))}
                </View>

                <View style={styles.footer} fixed>
                    <Text>
                        {BUSINESS.legalName} - No. SSM {BUSINESS.registrationNo}
                    </Text>
                    <Text>
                        {doc.title.ms} {doc.number}
                    </Text>
                </View>
            </Page>
        </Document>
    );
}

/** The PDF file of a document. */
export function renderDocumentPdf(doc: DocumentView): Promise<Buffer> {
    return renderToBuffer(<DocumentPdf doc={doc} />);
}
