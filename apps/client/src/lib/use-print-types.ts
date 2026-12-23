"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PRINT_TYPES, type PrintTypeDef } from "@udo/shared";

const FALLBACK: PrintTypeDef[] = PRINT_TYPES.map((t) => ({ ...t }));
let cache: PrintTypeDef[] | null = null;
let inflight: Promise<PrintTypeDef[]> | null = null;

function load(): Promise<PrintTypeDef[]> {
  if (cache) return Promise.resolve(cache);
  inflight ??= fetch("/api/print-types")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((rows: PrintTypeDef[]) => {
      cache = Array.isArray(rows) && rows.length ? rows : FALLBACK;
      return cache;
    })
    .catch(() => FALLBACK) // keep the customizer usable if the request fails
    .finally(() => { inflight = null; });
  return inflight;
}

/** Staff write in Ukrainian and English: Ukrainian for uk, English for every other language. */
export const localizedDescription = (uk: string | undefined, en: string | undefined, locale: string) => (locale === "uk" ? uk : en) || "";

/**
 * Active print types from the admin (print_types table) in the language of the page;
 * built-in list until loaded or on error.
 */
export function usePrintTypes(): PrintTypeDef[] {
  const [types, setTypes] = useState<PrintTypeDef[]>(cache ?? FALLBACK);
  useEffect(() => {
    let alive = true;
    void load().then((t) => { if (alive) setTypes(t); });
    return () => { alive = false; };
  }, []);
  const locale = useLocale();
  const t = useTranslations("editor");
  return useMemo(() => types.map((type) => {
    const translated = t.has(`qty.methods.${type.id}`) ? t(`qty.methods.${type.id}`) : "";
    const other = locale === "en" ? type.label_en || translated : translated || type.label_en;
    return { ...type, label: (locale !== "uk" && other) || type.label, desc: localizedDescription(type.desc, type.desc_en, locale) };
  }), [types, locale, t]);
}
