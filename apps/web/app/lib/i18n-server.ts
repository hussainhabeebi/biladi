import { cookies } from "next/headers";
import { LANG_COOKIE, isLang, translate, type Key, type Lang } from "./i18n";

/** The visitor's language (biladi_lang cookie), for server components. English by default. */
export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : "en";
}

/** A translator bound to the visitor's language. */
export async function getT() {
  const lang = await getLang();
  return { lang, t: (key: Key, vars?: Record<string, string>) => translate(lang, key, vars) };
}
