import type { SyncResult } from "@udo/shared/integrations";
import { defaultLocale, locales, type Locale } from "@/i18n/routing";
import { notifyTeam } from "@/lib/inbox-dispatch";

export const isPaymentId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

export const siteUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "https://u-do-craft.store").replace(/\/$/, "");

export const localeOf = (value: unknown): Locale => locales.find((l) => l === value) ?? defaultLocale;

export const payPath = (id: string, locale: Locale) => `${locale === defaultLocale ? "" : `/${locale}`}/pay/${id}`;

/** New money or a refund: the note in the order chat also goes to the team's Telegram group. */
export async function announce(result: Partial<SyncResult> | null): Promise<void> {
  if (result?.messageId) await notifyTeam(result.messageId);
}
