// The services from the BILADI BOOKING brief (section 4). Flights book online today; the
// others start as an enquiry: the customer tells us what they need, our team prepares a
// quote and replies on WhatsApp, phone or email (POST /api/enquiries → Admin → Support).
// When a service can be booked online, give it an `href` and the cards link there instead.
//
// Arabic: every visible text has an `ar` version. Answers are always SAVED in English
// (field label as the key, the English option as the value) so staff read one language.

import { HOTELS_ENABLED } from "./features";
import type { Lang } from "./i18n";

export type ServiceKey = "FLIGHT" | "HOTEL" | "UMRAH_HOTEL" | "TRANSFER" | "CAR_RENTAL" | "HOLIDAY" | "VISA" | "INSURANCE";

export interface ServiceField {
  label:          string;               // English label — also the key saved with the enquiry
  labelAr:        string;
  type:           "text" | "date" | "number" | "select";
  options?:       string[];             // English values (saved)
  optionsAr?:     string[];             // shown in Arabic, same order
  placeholder?:   string;
  placeholderAr?: string;
  required?:      boolean;
  min?:           number;
  max?:           number;
  wide?:          boolean;              // spans the full form row
}

export interface Service {
  key:      ServiceKey;
  title:    string;  titleAr: string;
  short:    string;  shortAr: string;   // card line
  intro:    string;  introAr: string;   // lead text on the enquiry form
  href?:    string;                     // bookable online: link here instead of the enquiry form
  fields:   ServiceField[];
}

const travellers: ServiceField = { label: "Travellers", labelAr: "عدد المسافرين", type: "number", min: 1, max: 50, placeholder: "2", placeholderAr: "2", required: true };

export const SERVICES: Service[] = [
  {
    key: "FLIGHT", title: "Flights", titleAr: "الطيران", href: "/#flight-search",
    short: "Domestic and international flights, compared side by side.", shortAr: "رحلات داخلية ودولية مع مقارنة الأسعار.",
    intro: "Need help with a group, a complex route or a special fare? Tell us your plan.", introAr: "تحتاج مساعدة في حجز مجموعة أو مسار معقد أو سعر خاص؟ أخبرنا بخطتك.",
    fields: [
      { label: "From", labelAr: "من", type: "text", placeholder: "Riyadh (RUH)", placeholderAr: "الرياض (RUH)", required: true },
      { label: "To", labelAr: "إلى", type: "text", placeholder: "Cairo (CAI)", placeholderAr: "القاهرة (CAI)", required: true },
      { label: "Departure date", labelAr: "تاريخ المغادرة", type: "date", required: true },
      { label: "Return date", labelAr: "تاريخ العودة", type: "date" },
      travellers,
      { label: "Cabin", labelAr: "الدرجة", type: "select", options: ["Economy", "Premium economy", "Business", "First"], optionsAr: ["الاقتصادية", "الاقتصادية الممتازة", "رجال الأعمال", "الأولى"] },
    ],
  },
  {
    key: "HOTEL", title: "Hotels", titleAr: "الفنادق", ...(HOTELS_ENABLED ? { href: "/hotels" } : {}),
    short: "Hotels worldwide, from city stays to family resorts.", shortAr: "فنادق حول العالم، من إقامات المدن إلى المنتجعات العائلية.",
    intro: "Tell us where and when — we’ll send you the best options for your budget.", introAr: "أخبرنا بالوجهة والتاريخ — وسنرسل لك أفضل الخيارات حسب ميزانيتك.",
    fields: [
      { label: "Destination", labelAr: "الوجهة", type: "text", placeholder: "City or hotel name", placeholderAr: "المدينة أو اسم الفندق", required: true },
      { label: "Check-in", labelAr: "تاريخ الوصول", type: "date", required: true },
      { label: "Check-out", labelAr: "تاريخ المغادرة", type: "date", required: true },
      { label: "Rooms", labelAr: "عدد الغرف", type: "number", min: 1, max: 20, placeholder: "1", placeholderAr: "1" },
      { label: "Guests", labelAr: "عدد النزلاء", type: "number", min: 1, max: 60, placeholder: "2", placeholderAr: "2", required: true },
      { label: "Hotel class", labelAr: "تصنيف الفندق", type: "select", options: ["Any", "3 star", "4 star", "5 star"], optionsAr: ["أي تصنيف", "٣ نجوم", "٤ نجوم", "٥ نجوم"] },
    ],
  },
  {
    key: "UMRAH_HOTEL", title: "Umrah hotels", titleAr: "فنادق العمرة",
    short: "Makkah and Madinah hotels close to the Haram.", shortAr: "فنادق مكة المكرمة والمدينة المنورة بالقرب من الحرم.",
    intro: "Stay close to the Haram. Tell us your dates and we’ll find rooms that suit your group.", introAr: "أقم بالقرب من الحرم. أخبرنا بتواريخك وسنجد الغرف المناسبة لمجموعتك.",
    fields: [
      { label: "City", labelAr: "المدينة", type: "select", options: ["Makkah", "Madinah", "Makkah and Madinah"], optionsAr: ["مكة المكرمة", "المدينة المنورة", "مكة والمدينة"], required: true },
      { label: "Check-in", labelAr: "تاريخ الوصول", type: "date", required: true },
      { label: "Check-out", labelAr: "تاريخ المغادرة", type: "date", required: true },
      { label: "Rooms", labelAr: "عدد الغرف", type: "number", min: 1, max: 20, placeholder: "1", placeholderAr: "1" },
      { label: "Guests", labelAr: "عدد النزلاء", type: "number", min: 1, max: 60, placeholder: "4", placeholderAr: "4", required: true },
      { label: "Distance to the Haram", labelAr: "المسافة من الحرم", type: "select", options: ["Walking distance (under 500 m)", "Up to 1 km", "Any — best price"], optionsAr: ["قريب جداً (أقل من ٥٠٠ م)", "حتى ١ كم", "أي مسافة — أفضل سعر"] },
    ],
  },
  {
    key: "TRANSFER", title: "Transfers", titleAr: "التنقلات",
    short: "Airport pick-ups and intercity rides, e.g. Jeddah → Makkah.", shortAr: "استقبال من المطار وتنقل بين المدن، مثل جدة ← مكة.",
    intro: "Airport pick-up, hotel drop-off or an intercity ride — we’ll arrange a driver.", introAr: "استقبال من المطار، توصيل إلى الفندق أو تنقل بين المدن — نرتب لك سائقاً.",
    fields: [
      { label: "Pick-up", labelAr: "نقطة الانطلاق", type: "text", placeholder: "King Abdulaziz Airport, Jeddah", placeholderAr: "مطار الملك عبدالعزيز، جدة", required: true },
      { label: "Drop-off", labelAr: "نقطة الوصول", type: "text", placeholder: "Hotel in Makkah", placeholderAr: "فندق في مكة", required: true },
      { label: "Date", labelAr: "التاريخ", type: "date", required: true },
      { label: "Time", labelAr: "الوقت", type: "text", placeholder: "e.g. 14:30 or flight number", placeholderAr: "مثال: 14:30 أو رقم الرحلة" },
      { label: "Passengers", labelAr: "عدد الركاب", type: "number", min: 1, max: 60, placeholder: "3", placeholderAr: "3", required: true },
      { label: "Vehicle", labelAr: "نوع المركبة", type: "select", options: ["Sedan", "SUV / family car", "Van (up to 10)", "Bus (group)"], optionsAr: ["سيدان", "دفع رباعي / عائلية", "فان (حتى ١٠ ركاب)", "حافلة (مجموعة)"] },
    ],
  },
  {
    key: "CAR_RENTAL", title: "Car rental", titleAr: "تأجير السيارات",
    short: "Self-drive cars or a car with a chauffeur.", shortAr: "سيارة بدون سائق أو مع سائق خاص.",
    intro: "Self-drive or with a professional chauffeur, for a day or a whole trip.", introAr: "بدون سائق أو مع سائق محترف، ليوم واحد أو للرحلة كاملة.",
    fields: [
      { label: "Rental type", labelAr: "نوع الإيجار", type: "select", options: ["Self-drive", "With chauffeur"], optionsAr: ["بدون سائق", "مع سائق"], required: true },
      { label: "Pick-up city", labelAr: "مدينة الاستلام", type: "text", placeholder: "Riyadh", placeholderAr: "الرياض", required: true },
      { label: "Pick-up date", labelAr: "تاريخ الاستلام", type: "date", required: true },
      { label: "Return date", labelAr: "تاريخ الإرجاع", type: "date", required: true },
      { label: "Car type", labelAr: "فئة السيارة", type: "select", options: ["Economy", "Sedan", "SUV", "Luxury", "Van"], optionsAr: ["اقتصادية", "سيدان", "دفع رباعي", "فاخرة", "فان"] },
    ],
  },
  {
    key: "HOLIDAY", title: "Holiday packages", titleAr: "باقات العطلات",
    short: "Domestic and international holidays, planned for you.", shortAr: "عطلات داخلية ودولية مخططة لك بالكامل.",
    intro: "Flights, hotels, transfers and tours in one package. Tell us your dream trip.", introAr: "طيران وفنادق وتنقلات وجولات في باقة واحدة. أخبرنا عن رحلة أحلامك.",
    fields: [
      { label: "Destination", labelAr: "الوجهة", type: "text", placeholder: "AlUla, Georgia, Maldives…", placeholderAr: "العلا، جورجيا، المالديف…", required: true },
      { label: "Travel month", labelAr: "شهر السفر", type: "text", placeholder: "e.g. March 2027", placeholderAr: "مثال: مارس 2027", required: true },
      { label: "Nights", labelAr: "عدد الليالي", type: "number", min: 1, max: 60, placeholder: "5", placeholderAr: "5" },
      travellers,
      { label: "Budget per person (SAR)", labelAr: "الميزانية للشخص (ريال)", type: "text", placeholder: "e.g. 4,000", placeholderAr: "مثال: 4,000" },
      { label: "Trip style", labelAr: "نوع الرحلة", type: "select", options: ["Family", "Honeymoon", "Friends", "Business", "Religious"], optionsAr: ["عائلية", "شهر عسل", "أصدقاء", "عمل", "دينية"] },
    ],
  },
  {
    key: "VISA", title: "Visa assistance", titleAr: "خدمات التأشيرات",
    short: "Help with visa requirements and applications.", shortAr: "مساعدة في متطلبات التأشيرة وتقديم الطلب.",
    intro: "We’ll explain the requirements and help you prepare your visa application.", introAr: "نوضح لك المتطلبات ونساعدك في تجهيز طلب التأشيرة.",
    fields: [
      { label: "Destination country", labelAr: "دولة الوجهة", type: "text", placeholder: "e.g. United Kingdom", placeholderAr: "مثال: المملكة المتحدة", required: true },
      { label: "Nationality", labelAr: "الجنسية", type: "text", placeholder: "e.g. Saudi", placeholderAr: "مثال: سعودي", required: true },
      { label: "Visa type", labelAr: "نوع التأشيرة", type: "select", options: ["Tourist", "Business", "Family visit", "Student", "Transit"], optionsAr: ["سياحية", "عمل", "زيارة عائلية", "دراسة", "عبور"] },
      { label: "Travel date", labelAr: "تاريخ السفر", type: "date" },
      travellers,
    ],
  },
  {
    key: "INSURANCE", title: "Travel insurance", titleAr: "تأمين السفر",
    short: "Medical and trip cover for every journey.", shortAr: "تغطية طبية وتغطية للرحلة في كل سفر.",
    intro: "Travel with peace of mind. Tell us about your trip and we’ll suggest a plan.", introAr: "سافر براحة بال. أخبرنا عن رحلتك وسنقترح عليك الخطة المناسبة.",
    fields: [
      { label: "Destination", labelAr: "الوجهة", type: "text", placeholder: "Country or region", placeholderAr: "الدولة أو المنطقة", required: true },
      { label: "Start date", labelAr: "تاريخ البداية", type: "date", required: true },
      { label: "End date", labelAr: "تاريخ النهاية", type: "date", required: true },
      travellers,
      { label: "Cover needed", labelAr: "التغطية المطلوبة", type: "select", options: ["Medical", "Medical + trip cancellation", "Schengen visa cover", "Not sure — advise me"], optionsAr: ["طبية", "طبية + إلغاء الرحلة", "تأمين تأشيرة شنغن", "غير متأكد — انصحوني"] },
    ],
  },
];

export const serviceByKey = (key: string | null | undefined) => SERVICES.find((s) => s.key === key);

/** Where a service card leads: the booking page when bookable, else its enquiry form. */
export const serviceHref = (s: Service) => s.href ?? `/services?type=${s.key}#enquiry`;

/** Visible text in the visitor's language. */
export const sTitle = (s: Service, lang: Lang) => (lang === "ar" ? s.titleAr : s.title);
export const sShort = (s: Service, lang: Lang) => (lang === "ar" ? s.shortAr : s.short);
export const sIntro = (s: Service, lang: Lang) => (lang === "ar" ? s.introAr : s.intro);
export const fLabel = (f: ServiceField, lang: Lang) => (lang === "ar" ? f.labelAr : f.label);
export const fPlaceholder = (f: ServiceField, lang: Lang) => (lang === "ar" ? f.placeholderAr ?? f.placeholder : f.placeholder);
export const fOptionLabel = (f: ServiceField, i: number, lang: Lang) => (lang === "ar" ? f.optionsAr?.[i] ?? f.options?.[i] : f.options?.[i]) ?? "";
