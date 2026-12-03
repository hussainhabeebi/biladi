"use client";

import { createContext, useContext } from "react";
import { LANG_COOKIE, translate, type Key, type Lang } from "../lib/i18n";

const LangContext = createContext<Lang>("en");

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

/** The current language and a translator, for client components. */
export function useT() {
  const lang = useContext(LangContext);
  return { lang, t: (key: Key, vars?: Record<string, string>) => translate(lang, key, vars) };
}

/** Save the choice for a year and show the page again in that language. */
export function setLanguage(lang: Lang) {
  document.cookie = `${LANG_COOKIE}=${lang}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax`;
  window.location.reload();
}
