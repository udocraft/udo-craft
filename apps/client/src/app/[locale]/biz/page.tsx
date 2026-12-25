import { getTranslations, setRequestLocale } from "next-intl/server";
import { BizSections } from "@/app/_home/HomeSections";
import { cmsFaq } from "@/app/_home/context";
import { faqJsonLd, loadHomeData, organizationJsonLd } from "@/app/_home/data";
import { getCompany } from "@/lib/site-contacts";
import { jsonLdHtml, pageMetadata, SITE_URL } from "@/lib/seo";

export const revalidate = 60;

const FAQ_KEYS = ["0", "1", "2", "3", "4", "5"] as const;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, path: "/biz", title: t("bizTitle"), description: t("bizDescription") });
}

/** Company-facing page: corporate merch, services, process, proof and the quote form. */
export default async function BizPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [tMeta, tFaq, ctx] = await Promise.all([
    getTranslations({ locale, namespace: "meta" }),
    getTranslations({ locale, namespace: "faq" }),
    loadHomeData(locale),
  ]);

  // Same source as the visible <Faq>: the admin's list on uk, else translations.
  const faqItems =
    cmsFaq(ctx) ?? FAQ_KEYS.map((k) => ({ question: tFaq(`items.${k}.question`), answer: tFaq(`items.${k}.answer`) }));

  const jsonLd = [organizationJsonLd(SITE_URL, tMeta("bizDescription"), await getCompany()), faqJsonLd(faqItems)];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      <BizSections ctx={ctx} />
    </>
  );
}
