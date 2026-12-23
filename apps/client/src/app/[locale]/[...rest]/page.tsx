import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

// Any address no other route answers. Without this Next shows its own bare English 404,
// outside the locale layout. Keep loading.tsx out of [locale]/ itself: it would stream
// this route, and the response would be 200 instead of 404.
export function generateStaticParams() {
  return [];
}

export default async function UnknownPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  notFound();
}
