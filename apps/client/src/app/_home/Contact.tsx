import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { telHref } from "@udo/shared/company";
import { Section } from "@udo/ui";
import { buttonVariants } from "@udo/ui/components/ui/button-variants";
import { Link } from "@/i18n/navigation";
import { ContactForm } from "@/components/ContactForm";
import { socialLinks } from "@/components/social-links";
import type { SiteContacts } from "@/lib/contacts";
import { cmsAttrs, cmsText, type HomeCtx } from "./context";

export async function Contact({ ctx, contacts }: { ctx: HomeCtx; contacts: SiteContacts }) {
  const [t, tContact, tCta] = await Promise.all([
    getTranslations({ locale: ctx.locale, namespace: "homeContact" }),
    getTranslations({ locale: ctx.locale, namespace: "contact" }),
    getTranslations({ locale: ctx.locale, namespace: "finalCta" }),
  ]);

  const linkCls =
    "inline-flex min-h-11 items-center rounded-control text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <Section id="contact" tone="inverse" aria-labelledby="contact-heading">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
        <div>
          <h2 id="contact-heading" className="text-h1 font-semibold text-balance" {...cmsAttrs(ctx, "home_contact", "heading")}>
            {cmsText(ctx, "home_contact", "heading", t("heading"))}
          </h2>
          <p className="mt-4 max-w-md text-lede text-muted-foreground" {...cmsAttrs(ctx, "home_contact", "subtext")}>
            {cmsText(ctx, "home_contact", "subtext", t("subtext"))}
          </p>

          <div className="mt-8">
            <Link href="/order" prefetch={false} className={buttonVariants({ variant: "primary", size: "lg" })}>
              {tCta("cta")} <ArrowRight aria-hidden="true" />
            </Link>
            <p className="mt-3 text-sm text-muted-foreground">{tCta("footer")}</p>
          </div>

          <dl className="mt-10 space-y-5">
            {contacts.emails.length > 0 && (
              <div>
                <dt className="text-sm text-muted-foreground">Email</dt>
                {contacts.emails.map((email) => <dd key={email}><a className={linkCls} href={`mailto:${email}`}>{email}</a></dd>)}
              </div>
            )}
            {contacts.phones.length > 0 && (
              <div>
                <dt className="text-sm text-muted-foreground">{tContact("phone")}</dt>
                {contacts.phones.map((phone) => <dd key={phone}><a className={linkCls} href={telHref(phone)}>{phone}</a></dd>)}
              </div>
            )}
            <div>
              <dt className="text-sm text-muted-foreground">{tContact("address")}</dt>
              <dd className="py-2">
                {contacts.address}
                <span className="mt-1 block text-sm text-muted-foreground">{[t("visitNote"), contacts.hours].filter(Boolean).join("\u00a0· ")}</span>
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap gap-3">
            {socialLinks(contacts).map(({ href, label, Icon }) => (
              <a key={href} href={href} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
                <Icon aria-hidden="true" /> {label}
              </a>
            ))}
          </div>
        </div>

        <ContactForm />
      </div>
    </Section>
  );
}
