"use client";

import { usePathname } from "next/navigation";
import { BUSINESS } from "../lib/business";
import { useT } from "./LangProvider";

// Floating "chat with us" button. Hidden on booking and payment steps so it never
// covers a Pay / Continue button; elsewhere it is one tap to a real person.
const HIDDEN_ON = ["/book", "/checkout", "/pay", "/hotels/book", "/insurance/booking", "/search/journey", "/login", "/signup", "/stays/checkout", "/air/checkout"];

export default function WhatsAppButton() {
  const pathname = usePathname() ?? "/";
  const { lang, t } = useT();
  if (HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return (
    <a className={`wa-float${lang === "ar" ? " wa-float-rtl" : ""}`} href={`${BUSINESS.whatsappHref}?text=${encodeURIComponent(t("wa.text"))}`}
      target="_blank" rel="noopener" aria-label={t("wa.aria")} lang={lang}>
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="currentColor">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.2-.2-.5-.3Z" />
      </svg>
      <span className="wa-float-label">{t("wa.label")}</span>
    </a>
  );
}
