import { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getPublishedPage } from "@/lib/cms-page";
import { pageMetadata } from "@/lib/seo";
import { ContentPageShell } from "@/app/_components/ContentPageShell";
import { LegalDetails } from "@/app/_components/LegalDetails";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "privacy" });
  return pageMetadata({ locale, path: "/privacy", title: `${t("title")} — U:DO` });
}

// CMS legal text rarely changes; rebuild at most every 5 minutes.
export const revalidate = 300;

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "privacy" });
  const content = await getPublishedPage("page_privacy");
  const html = content?.html ?? "";

  return (
    <ContentPageShell
      title={content?.title || t("title")}
      html={html || null}
      emptyMessage={t("noContent")}
    >
      <LegalDetails />
    </ContentPageShell>
  );
}
