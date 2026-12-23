import { locales, routing, type Locale } from "./routing";

/** Locale of a site path. English has no prefix, so anything unknown is the default locale. */
export function localeFromPath(path: string): Locale {
  const first = path.split(/[/?#]/)[1];
  return locales.find((l) => l === first) ?? routing.defaultLocale;
}
