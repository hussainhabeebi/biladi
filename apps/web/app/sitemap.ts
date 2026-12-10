import type { MetadataRoute } from "next";
import { BUSINESS } from "./lib/business";
import { SERVICES } from "./lib/services";

// /sitemap.xml — the public pages search engines should know about. Add new public pages here.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = BUSINESS.website;
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: "daily" | "weekly" | "monthly" | "yearly") =>
    ({ url: `${base}${path}`, lastModified: now, changeFrequency, priority });
  return [
    page("/", 1, "daily"),
    page("/services", 0.9, "weekly"),
    page("/stays", 0.8, "weekly"),
    // One entry per service quote form (Umrah hotels, transfers, car rental…).
    ...SERVICES.filter((s) => !s.href).map((s) => page(`/services?type=${s.key}`, 0.8, "weekly")),
    page("/faq", 0.7, "monthly"),
    page("/travel-check", 0.5, "monthly"),
    page("/about", 0.5, "monthly"),
    page("/contact", 0.6, "monthly"),
    page("/terms", 0.3, "yearly"),
    page("/privacy", 0.3, "yearly"),
    page("/refund-policy", 0.3, "yearly"),
    page("/shipping-policy", 0.2, "yearly"),
    page("/cookie-policy", 0.2, "yearly"),
  ];
}
