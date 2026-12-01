// The services from the BILADI BOOKING brief (section 4). Flights book online today; the
// others start as an enquiry: the customer tells us what they need, our team prepares a
// quote and replies on WhatsApp, phone or email (POST /api/enquiries → Admin → Support).
// When a service can be booked online, give it an `href` and the cards link there instead.

import { HOTELS_ENABLED } from "./features";

export type ServiceKey = "FLIGHT" | "HOTEL" | "UMRAH_HOTEL" | "TRANSFER" | "CAR_RENTAL" | "HOLIDAY" | "VISA" | "INSURANCE";

export interface ServiceField {
  label:        string;                 // also the key saved with the enquiry
  type:         "text" | "date" | "number" | "select";
  options?:     string[];
  placeholder?: string;
  required?:    boolean;
  min?:         number;
  max?:         number;
  wide?:        boolean;                // spans the full form row
}

export interface Service {
  key:      ServiceKey;
  title:    string;
  short:    string;                     // card line on the homepage
  intro:    string;                     // lead text on the enquiry form
  href?:    string;                     // bookable online: link here instead of the enquiry form
  fields:   ServiceField[];
}

const travellers: ServiceField = { label: "Travellers", type: "number", min: 1, max: 50, placeholder: "2", required: true };

export const SERVICES: Service[] = [
  {
    key: "FLIGHT", title: "Flights", href: "/#flight-search",
    short: "Domestic and international flights, compared side by side.",
    intro: "Need help with a group, a complex route or a special fare? Tell us your plan.",
    fields: [
      { label: "From", type: "text", placeholder: "Riyadh (RUH)", required: true },
      { label: "To", type: "text", placeholder: "Cairo (CAI)", required: true },
      { label: "Departure date", type: "date", required: true },
      { label: "Return date", type: "date" },
      travellers,
      { label: "Cabin", type: "select", options: ["Economy", "Premium economy", "Business", "First"] },
    ],
  },
  {
    key: "HOTEL", title: "Hotels", ...(HOTELS_ENABLED ? { href: "/hotels" } : {}),
    short: "Hotels worldwide, from city stays to family resorts.",
    intro: "Tell us where and when — we’ll send you the best options for your budget.",
    fields: [
      { label: "Destination", type: "text", placeholder: "City or hotel name", required: true },
      { label: "Check-in", type: "date", required: true },
      { label: "Check-out", type: "date", required: true },
      { label: "Rooms", type: "number", min: 1, max: 20, placeholder: "1" },
      { label: "Guests", type: "number", min: 1, max: 60, placeholder: "2", required: true },
      { label: "Hotel class", type: "select", options: ["Any", "3 star", "4 star", "5 star"] },
    ],
  },
  {
    key: "UMRAH_HOTEL", title: "Umrah hotels",
    short: "Makkah and Madinah hotels close to the Haram.",
    intro: "Stay close to the Haram. Tell us your dates and we’ll find rooms that suit your group.",
    fields: [
      { label: "City", type: "select", options: ["Makkah", "Madinah", "Makkah and Madinah"], required: true },
      { label: "Check-in", type: "date", required: true },
      { label: "Check-out", type: "date", required: true },
      { label: "Rooms", type: "number", min: 1, max: 20, placeholder: "1" },
      { label: "Guests", type: "number", min: 1, max: 60, placeholder: "4", required: true },
      { label: "Distance to the Haram", type: "select", options: ["Walking distance (under 500 m)", "Up to 1 km", "Any — best price"] },
    ],
  },
  {
    key: "TRANSFER", title: "Transfers",
    short: "Airport pick-ups and intercity rides, e.g. Jeddah → Makkah.",
    intro: "Airport pick-up, hotel drop-off or an intercity ride — we’ll arrange a driver.",
    fields: [
      { label: "Pick-up", type: "text", placeholder: "King Abdulaziz Airport, Jeddah", required: true },
      { label: "Drop-off", type: "text", placeholder: "Hotel in Makkah", required: true },
      { label: "Date", type: "date", required: true },
      { label: "Time", type: "text", placeholder: "e.g. 14:30 or flight number" },
      { label: "Passengers", type: "number", min: 1, max: 60, placeholder: "3", required: true },
      { label: "Vehicle", type: "select", options: ["Sedan", "SUV / family car", "Van (up to 10)", "Bus (group)"] },
    ],
  },
  {
    key: "CAR_RENTAL", title: "Car rental",
    short: "Self-drive cars or a car with a chauffeur.",
    intro: "Self-drive or with a professional chauffeur, for a day or a whole trip.",
    fields: [
      { label: "Rental type", type: "select", options: ["Self-drive", "With chauffeur"], required: true },
      { label: "Pick-up city", type: "text", placeholder: "Riyadh", required: true },
      { label: "Pick-up date", type: "date", required: true },
      { label: "Return date", type: "date", required: true },
      { label: "Car type", type: "select", options: ["Economy", "Sedan", "SUV", "Luxury", "Van"] },
    ],
  },
  {
    key: "HOLIDAY", title: "Holiday packages",
    short: "Domestic and international holidays, planned for you.",
    intro: "Flights, hotels, transfers and tours in one package. Tell us your dream trip.",
    fields: [
      { label: "Destination", type: "text", placeholder: "AlUla, Georgia, Maldives…", required: true },
      { label: "Travel month", type: "text", placeholder: "e.g. March 2027", required: true },
      { label: "Nights", type: "number", min: 1, max: 60, placeholder: "5" },
      travellers,
      { label: "Budget per person (SAR)", type: "text", placeholder: "e.g. 4,000" },
      { label: "Trip style", type: "select", options: ["Family", "Honeymoon", "Friends", "Business", "Religious"] },
    ],
  },
  {
    key: "VISA", title: "Visa assistance",
    short: "Help with visa requirements and applications.",
    intro: "We’ll explain the requirements and help you prepare your visa application.",
    fields: [
      { label: "Destination country", type: "text", placeholder: "e.g. United Kingdom", required: true },
      { label: "Nationality", type: "text", placeholder: "e.g. Saudi", required: true },
      { label: "Visa type", type: "select", options: ["Tourist", "Business", "Family visit", "Student", "Transit"] },
      { label: "Travel date", type: "date" },
      travellers,
    ],
  },
  {
    key: "INSURANCE", title: "Travel insurance",
    short: "Medical and trip cover for every journey.",
    intro: "Travel with peace of mind. Tell us about your trip and we’ll suggest a plan.",
    fields: [
      { label: "Destination", type: "text", placeholder: "Country or region", required: true },
      { label: "Start date", type: "date", required: true },
      { label: "End date", type: "date", required: true },
      travellers,
      { label: "Cover needed", type: "select", options: ["Medical", "Medical + trip cancellation", "Schengen visa cover", "Not sure — advise me"] },
    ],
  },
];

export const serviceByKey = (key: string | null | undefined) => SERVICES.find((s) => s.key === key);

/** Where a service card leads: the booking page when bookable, else its enquiry form. */
export const serviceHref = (s: Service) => s.href ?? `/services?type=${s.key}#enquiry`;
