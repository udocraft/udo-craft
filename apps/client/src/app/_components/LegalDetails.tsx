import { getTranslations } from "next-intl/server";
import { telHref } from "@udo/shared/company";
import { getCompany } from "@/lib/site-contacts";

const link = "hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Who sells on this site, under the legal texts. Details that are not filled in are left out. */
export async function LegalDetails() {
  const [t, company] = await Promise.all([getTranslations("contact"), getCompany()]);
  const entities = company.entities.filter((e) => e.showOnSite);
  if (!entities.length) return null;
  return (
    <section aria-labelledby="legal-details" className="mt-12 border-t border-border pt-8">
      <h2 id="legal-details" className="text-h4 font-semibold">{t("legalTitle")}</h2>
      {entities.map((e) => (
        <address key={e.name} className="mt-4 not-italic leading-relaxed text-muted-foreground">
          <span className="block font-medium text-foreground">{e.name}</span>
          {e.code && <span className="block">{t("legalCode")}: {e.code}</span>}
          {e.address && <span className="block">{e.address}</span>}
        </address>
      ))}
      <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-muted-foreground">
        {company.phones.map((p) => <a key={p} href={telHref(p)} className={link}>{p}</a>)}
        {company.emails.map((m) => <a key={m} href={`mailto:${m}`} className={link}>{m}</a>)}
      </p>
    </section>
  );
}
