import { getTranslations } from "next-intl/server";
import { ArrowRight, Instagram, Send } from "lucide-react";
import { Section } from "@udo/ui";
import { buttonVariants } from "@udo/ui/components/ui/button-variants";
import { Link } from "@/i18n/navigation";
import { ContactForm } from "@/components/ContactForm";
import { cmsAttrs, cmsText, cmsValue, type HomeCtx } from "./context";
import { DEFAULT_CONTACTS } from "@/lib/contacts";

export async function Contact({ ctx }: { ctx: HomeCtx }) {
  const [t, tContact, tCta] = await Promise.all([
    getTranslations({ locale: ctx.locale, namespace: "homeContact" }),
    getTranslations({ locale: ctx.locale, namespace: "contact" }),
    getTranslations({ locale: ctx.locale, namespace: "finalCta" }),
  ]);

  const email = cmsValue(ctx, "home_contact", "email", "info@udocraft.com");
  const phone = cmsValue(ctx, "home_contact", "phone", "+380 63 070 33 072");
  const address = cmsText(ctx, "home_contact", "address", t("address"));
  const instagram = cmsValue(ctx, "home_contact", "instagram", "https://www.instagram.com/u.do.craft/");
  const telegram = cmsValue(ctx, "home_contact", "telegram", DEFAULT_CONTACTS.telegram);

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
            <div>
              <dt className="text-sm text-muted-foreground">Email</dt>
              <dd>
                <a className={linkCls} href={`mailto:${email}`}>
                  {email}
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{tContact("phone")}</dt>
              <dd>
                <a className={linkCls} href={`tel:${phone.replace(/\s/g, "")}`}>
                  {phone}
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{tContact("address")}</dt>
              <dd className="py-2">
                {address}
                <span className="mt-1 block text-sm text-muted-foreground">({t("visitNote")})</span>
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap gap-3">
            <a href={instagram} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
              <Instagram aria-hidden="true" /> Instagram
            </a>
            <a href={telegram} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
              <Send aria-hidden="true" /> Telegram
            </a>
          </div>
        </div>

        <ContactForm />
      </div>
    </Section>
  );
}
