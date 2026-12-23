import type { NextPageContext } from "next";
import localFont from "next/font/local";
import Head from "next/head";
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import LocaleError from "@/app/[locale]/error";
import { pickMessages } from "@/i18n/client-messages";
import { localeFromPath } from "@/i18n/locale-from-path";

const geistSans = localFont({ src: "../app/fonts/GeistVF.woff", variable: "--font-geist-sans", weight: "100 900", display: "swap" });

interface Props {
  locale: string;
  messages: AbstractIntlMessages;
  title: string;
}

/**
 * Next 14 answers with this Pages Router file, not with app/[locale]/error.tsx, when an ISR page
 * throws and has no saved copy (a product page during a database outage). It shows the same screen.
 */
export default function ErrorPage({ locale, messages, title }: Props) {
  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Europe/Kyiv">
      <Head><title>{`${title} | U:DO`}</title></Head>
      <div className={`${geistSans.variable} font-sans`}>
        <LocaleError error={ERROR} reset={() => window.location.reload()} />
      </div>
    </NextIntlClientProvider>
  );
}

const ERROR = new Error("The server could not render this page");

// Runs per request, so the page is in the visitor's language from the first byte.
ErrorPage.getInitialProps = async ({ req, asPath }: NextPageContext): Promise<Props> => {
  const locale = localeFromPath(asPath ?? req?.url ?? "/");
  // Server only: otherwise every translation file would get its own chunk in the browser build.
  const all: AbstractIntlMessages = typeof window === "undefined" ? (await import(`../../messages/${locale}.json`)).default : {};
  const messages = pickMessages(all, ["errorPage"]);
  return { locale, messages, title: (messages.errorPage as { title?: string } | undefined)?.title ?? "" };
};
