import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@udo/ui/components/ui/button-variants";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center bg-background px-gutter py-16 text-foreground">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold tabular-nums text-muted-foreground">404</p>
        <h1 className="mt-3 text-h1 font-semibold">{t("title")}</h1>
        <p className="mt-4 text-lede text-muted-foreground">{t("text")}</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/#catalog" className={buttonVariants({ variant: "primary" })}>{t("catalogue")}</Link>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>{t("home")}</Link>
        </div>
      </div>
    </main>
  );
}
