import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getPayment } from "@udo/shared/integrations";
import { SiteHeader } from "@/components/SiteHeader";
import { isPaymentId } from "@/lib/payments";
import { createServiceClient } from "@/lib/supabase/service";
import { PayCard } from "./PayCard";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ returned?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pay" });
  // The address is the customer's private link: keep it out of search and out of referrers.
  return { title: `${t("title")} — U:DO`, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function PayPage({ params, searchParams }: Props) {
  const [{ locale, id }, { returned }] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);
  const payment = isPaymentId(id) ? await getPayment(createServiceClient(), id) : null;
  if (!payment) notFound();
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-md px-gutter pb-24 pt-28">
        <PayCard
          id={payment.id} orderNumber={payment.order_number} purpose={payment.purpose}
          amountCents={payment.amount_cents} initialStatus={payment.status} returned={returned === "1"}
        />
      </main>
    </div>
  );
}
