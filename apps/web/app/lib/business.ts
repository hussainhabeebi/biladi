// The business behind biladibookings.com, shown on the legal, contact and about
// pages and in the footer. Payment gateways check these against the KYC details,
// so keep them identical to the commercial registration (CR) documents.
export const BUSINESS = {
  brand:        "BILADI BOOKING",
  // Official name on the Commercial Registration and VAT certificates
  // (one-person limited liability company; Arabic: شركة بيلادي لينكس).
  legalName:    "BILADI LINKS Company",
  legalNameAr:  "شركة بيلادي لينكس",     // exactly as on the National Address proof
  tagline:      "Your Journey. Our Commitment.",
  // Footer legal statement required by the brand brief.
  legalStatement: "BILADI BOOKING is a digital booking brand owned and operated by BILADI LINKS Company, Saudi Arabia.",
  corporateSite: "https://www.biladilinks.com",
  // Saudi Commercial Registration and VAT numbers
  // (shown on legal pages and on ZATCA tax invoices).
  crNumber:     "7054982181",
  vatNumber:    "314958867800003",
  website:      "https://www.biladibookings.com",
  email:        "info@biladilinks.com",
  phone:        "+966 57 934 0556",
  phoneHref:    "tel:+966579340556",
  whatsappHref: "https://wa.me/966579340556",
  mapsHref:     "https://maps.app.goo.gl/5YBVj11oz34ZQDME9",
  hours:        "Sunday to Thursday, 9:00 AM – 6:00 PM (AST, UTC+3) — email and WhatsApp monitored daily",
  // Business address (Saudi National Address, short address RCSB3074). Lines are shown in order.
  address:      [
    "Building 3074, Omar Al Mukhtar Street",
    "Al Amal District, Secondary No. 7487",
    "Riyadh 12644",
    "Kingdom of Saudi Arabia",
  ] as string[],
  jurisdiction: "Riyadh, Kingdom of Saudi Arabia",
  country:      "Saudi Arabia",
  // Last time the policies changed (shown on each legal page).
  policiesUpdated: "30 November 2026",
} as const;
