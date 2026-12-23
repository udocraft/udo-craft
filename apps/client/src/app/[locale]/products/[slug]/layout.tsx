import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { BASE_CLIENT_NAMESPACES, PRODUCT_NAMESPACES, pickMessages } from "@/i18n/client-messages";

/** Adds the product page texts to the messages of the root layout. */
export default async function ProductLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const messages = pickMessages(await getMessages({ locale }), [...BASE_CLIENT_NAMESPACES, ...PRODUCT_NAMESPACES]);
  return <NextIntlClientProvider locale={locale} messages={messages}>{children}</NextIntlClientProvider>;
}
