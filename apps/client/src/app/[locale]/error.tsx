"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@udo/ui";
import { buttonVariants } from "@udo/ui/components/ui/button-variants";
import { Link } from "@/i18n/navigation";

export default function LocaleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errorPage");

  useEffect(() => {
    console.error("Global error:", error);
    if (error.digest) console.error("Error digest:", error.digest);
  }, [error]);

  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center bg-background px-gutter py-16 text-foreground">
      <div className="max-w-md text-center">
        <h1 className="text-h1 font-semibold">{t("title")}</h1>
        <p className="mt-4 text-lede text-muted-foreground">{t("text")}</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button onClick={reset}>{t("retry")}</Button>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>{t("home")}</Link>
        </div>
      </div>
    </main>
  );
}
