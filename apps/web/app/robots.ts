import type { MetadataRoute } from "next";
import { BUSINESS } from "./lib/business";

// /robots.txt — search engines may read the public pages; booking, payment, account and
// admin pages are private or per-visitor and stay out of search results.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: "*",
      allow: "/",
      disallow: ["/book", "/checkout", "/pay", "/payments", "/account", "/trips", "/wallet", "/admin", "/login", "/signup",
        "/forgot-password", "/reset-password", "/search", "/hotels/book", "/insurance/booking", "/stays/results", "/stays/hotel", "/stays/checkout", "/stays/booking", "/air/", "/api/"],
    }],
    sitemap: `${BUSINESS.website}/sitemap.xml`,
    host: BUSINESS.website,
  };
}
