// The registered business, as printed on invoices and receipts.
// From the SSM registration (Akta Pendaftaran Perniagaan 1956). The registration is
// renewed yearly: if the number ever changes, change it here only.
export const BUSINESS = {
    legalName: 'TUAH SUCI ENTERPRISE',
    tradingName: 'Tuah Suci Homestay',
    registrationNo: '202503260171 (JM1032773-H)',
    addressLines: ['124 Kampung Teluk Jamat', '06400 Pokok Sena, Kedah'],
    phone: '+60 17-524 0056',
    whatsAppNumber: '60175240056',
    // Keep the current public inbox until the domain mailbox can receive mail.
    supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || 'mohdnazet1@gmail.com',
} as const;

export const whatsAppUrl = `https://wa.me/${BUSINESS.whatsAppNumber}`;
