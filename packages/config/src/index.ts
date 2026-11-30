// Shared constants across all apps

export const PLATFORM_SLUG = "biladi";
export const PLATFORM_DOMAIN = "biladibookings.com";

// Saudi Arabia — default popular routes
export const POPULAR_ROUTES = [
  { origin: "RUH", destination: "DXB", label: "Riyadh → Dubai"     },
  { origin: "JED", destination: "DXB", label: "Jeddah → Dubai"     },
  { origin: "RUH", destination: "JED", label: "Riyadh → Jeddah"    },
  { origin: "RUH", destination: "MED", label: "Riyadh → Madinah"   },
  { origin: "DMM", destination: "DOH", label: "Dammam → Doha"      },
  { origin: "RUH", destination: "CAI", label: "Riyadh → Cairo"     },
  { origin: "JED", destination: "IST", label: "Jeddah → Istanbul"  },
  { origin: "RUH", destination: "LHR", label: "Riyadh → London"    },
] as const;

// Supported currencies with metadata
export const CURRENCIES = {
  SAR: { symbol: "ر.س", name: "Saudi Riyal",  locale: "ar-SA" },
  INR: { symbol: "₹", name: "Indian Rupee",  locale: "en-IN" },
  AED: { symbol: "د.إ", name: "UAE Dirham",  locale: "ar-AE" },
  USD: { symbol: "$", name: "US Dollar",      locale: "en-US" },
} as const;

// Plan feature matrix — drives showPoweredBy and other feature gating
export const PLAN_FEATURES = {
  TRIAL:        { customDomain: false, showPoweredBy: true,  ownWhatsApp: false, ownSupplier: false },
  STARTER:      { customDomain: false, showPoweredBy: true,  ownWhatsApp: false, ownSupplier: false },
  PROFESSIONAL: { customDomain: true,  showPoweredBy: false, ownWhatsApp: true,  ownSupplier: false },
  ENTERPRISE:   { customDomain: true,  showPoweredBy: false, ownWhatsApp: true,  ownSupplier: true  },
} as const;

// Booking status display labels
export const BOOKING_STATUS_LABELS: Record<string, string> = {
  SEARCHED:        "Searching",
  HELD:            "On Hold",
  PAYMENT_PENDING: "Awaiting Payment",
  PAYMENT_FAILED:  "Payment Failed",
  CONFIRMED:       "Confirmed",
  TICKETED:        "Ticketed",
  CANCELLED:       "Cancelled",
  REFUND_PENDING:  "Refund Pending",
  REFUNDED:        "Refunded",
  REISSUED:        "Reissued",
};
