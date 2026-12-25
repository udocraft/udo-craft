"use client";

import { useId, useState } from "react";
import { Link } from "@/i18n/navigation";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { telHref } from "@udo/shared/company";
import { MapPreview } from "@/components/MapPreview";
import { socialLinks } from "@/components/social-links";
import { resetConsent } from "@/lib/consent";
import type { SiteContacts } from "@/lib/contacts";
import { Button } from "@udo/ui";
import { FooterWordmark } from "./FooterWordmark";

interface FooterSectionProps {
  tagline: string; copyright: string; contacts: SiteContacts;
  /** The "ready to start" strip. The home page hides it: its contact section already ends in the same CTA. */
  showCta?: boolean;
  /** First-order discount promised for newsletter sign-ups. */
  discountPct?: number;
}

type FormState = "idle" | "loading" | "done" | "error" | "invalid";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function NewsletterForm({ pct }: { pct: number }) {
  const t = useTranslations("footer.newsletter");
  const locale = useLocale();
  const inputId = useId();
  const msgId = useId();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<FormState>("idle");

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const honeypot = (new FormData(e.currentTarget).get("website") as string) || "";
    if (!EMAIL_RE.test(email.trim())) { setState("invalid"); return; }
    setState("loading");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, locale, website: honeypot }),
      });
      setState(res.ok ? "done" : res.status === 400 ? "invalid" : "error");
    } catch {
      setState("error");
    }
  };

  const failed = state === "error" || state === "invalid";
  const message =
    state === "done" ? t("success", { pct }) :
    state === "error" ? t("error") :
    state === "invalid" ? t("invalid") : t("consent");

  return (
    <form onSubmit={onSubmit} noValidate className="w-full max-w-md">
      <label htmlFor={inputId} className="sr-only">{t("label")}</label>
      {/* Honeypot: hidden from people and assistive tech */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="flex items-center gap-3">
        <input
          id={inputId}
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => { setEmail(e.target.value); if (state !== "loading") setState("idle"); }}
          placeholder={t("placeholder")}
          aria-describedby={msgId}
          aria-invalid={state === "invalid"}
          disabled={state === "done"}
          className="h-14 min-w-0 flex-1 rounded-lg bg-foreground/10 px-6 text-base text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:bg-foreground/15 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={state === "loading" || state === "done"}
          aria-label={t("submit")}
          className="grid size-14 shrink-0 place-items-center rounded-full bg-foreground text-background transition-transform duration-fast hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:hover:scale-100"
        >
          {state === "loading" ? <Loader2 className="size-5 animate-spin" aria-hidden="true" />
            : state === "done" ? <Check className="size-5" aria-hidden="true" />
            : <ArrowRight className="size-5" aria-hidden="true" />}
        </button>
      </div>
      <p id={msgId} role={failed ? "alert" : "status"} className={`mt-3 pl-6 text-sm ${failed ? "text-destructive" : state === "done" ? "text-success" : "text-muted-foreground"}`}>
        {message}
      </p>
    </form>
  );
}

const contactLink =
  "inline-flex min-h-11 items-center text-base text-foreground/85 transition-colors duration-fast hover:text-foreground focus-visible:outline-none focus-visible:underline";

export function FooterSection({ tagline, copyright, contacts, showCta = true, discountPct = 10 }: FooterSectionProps) {
  const tHome = useTranslations("homeContact");
  const tContact = useTranslations("contact");
  const tNav = useTranslations("nav");
  const t = useTranslations("footer");
  const tn = useTranslations("footer.newsletter");
  const tc = useTranslations("consent");

  // Only links to pages and anchors that exist. Company offers live under /biz.
  const NAV = [
    {
      title: t("columns.products.title"),
      links: [
        { href: "/order",    label: t("columns.products.links.constructor") },
        { href: "/#catalog", label: t("columns.products.links.catalog") },
        { href: "/#how",     label: t("columns.company.links.how") },
      ],
    },
    {
      title: t("columns.business.title"),
      links: [
        { href: "/biz",          label: t("columns.business.links.overview") },
        { href: "/biz#services", label: t("columns.products.links.box") },
        { href: "/popup",        label: t("columns.products.links.popup") },
        { href: "/biz#about",    label: t("columns.company.links.about") },
      ],
    },
    {
      title: t("columns.support.title"),
      links: [
        { href: "/#faq",        label: t("columns.support.links.faq") },
        { href: "/biz#contact", label: t("columns.support.links.contact") },
        { href: "/cabinet",     label: t("columns.support.links.cabinet") },
      ],
    },
  ];
  return (
    <footer id="footer" className="inverse overflow-hidden bg-background text-foreground" aria-label={t("ariaLabel")}>
      {showCta && (
        <div className="border-b border-border">
          <div className="mx-auto flex w-full max-w-7xl flex-col items-start justify-between gap-6 px-gutter py-10 sm:flex-row sm:items-center">
            <div>
              <p className="text-h4 font-semibold">{t("readyToStart")}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t("readyDesc")}</p>
            </div>
            <Button asChild variant="primary" className="shrink-0">
              <Link href="/order">
                {t("startProject")} <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-7xl px-gutter pt-20 sm:pt-28">
        <div className="grid gap-16 lg:grid-cols-[1.1fr_1fr] lg:gap-10">
          {/* Offer + newsletter */}
          <div className="flex flex-col gap-8">
            <h2 className="max-w-[14ch] text-h1 font-semibold text-balance">{tn("title", { pct: discountPct })}</h2>
            <p className="max-w-md text-lede text-muted-foreground">{tn("desc")}</p>
            <NewsletterForm pct={discountPct} />
            <div className="flex flex-wrap gap-3 pt-4">
              {socialLinks(contacts).map(({ href, Icon, label }) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="grid size-14 place-items-center rounded-full bg-foreground/8 text-foreground/80 transition-colors duration-fast hover:bg-foreground/15 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Icon className="size-5" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          {/* Link columns */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3">
            {NAV.map((col) => (
              <nav key={col.title} aria-label={col.title} className="flex flex-col">
                <p className="mb-4 text-sm text-muted-foreground">{col.title}</p>
                <ul className="flex flex-col">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <Link href={l.href} className="inline-flex min-h-11 items-center text-base text-foreground/85 transition-colors duration-fast hover:text-foreground focus-visible:outline-none focus-visible:underline">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        {/* Where to find us */}
        <div className="mt-16 grid gap-6 border-t border-border pt-10 sm:mt-20 md:grid-cols-[1fr_1.6fr] md:items-center md:gap-10">
          <address className="flex flex-col items-start not-italic">
            <p className="text-sm text-muted-foreground">{tContact("address")}</p>
            <p className="mt-3 text-h4 font-semibold">{contacts.address}</p>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">{[tHome("visitNote"), contacts.hours].filter(Boolean).join("\u00a0· ")}</p>
            <div className="mt-4 flex flex-col">
              {contacts.phones.map((phone) => <a key={phone} href={telHref(phone)} className={contactLink}>{phone}</a>)}
              {contacts.emails.map((email) => <a key={email} href={`mailto:${email}`} className={contactLink}>{email}</a>)}
            </div>
          </address>
          <MapPreview contacts={contacts} label={`${tNav("directionsOpen")}: ${contacts.address}`} className="aspect-[3/2] w-full md:aspect-auto md:h-64" />
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col gap-3 border-t border-border py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} {copyright} <span className="hidden md:inline">· {tagline}</span>
          </p>
          <div className="flex flex-wrap gap-x-6">
            {[
              { href: "/privacy", label: tc("privacy") },
              { href: "/terms", label: tc("terms") },
            ].map((l) => (
              <Link key={l.label} href={l.href} className="inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors hover:text-foreground">
                {l.label}
              </Link>
            ))}
            <button type="button" onClick={resetConsent} className="inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors hover:text-foreground">
              {tc("cookieSettings")}
            </button>
          </div>
        </div>

        {/* Closing wordmark: faint full logo revealed top to bottom, then "what you love ♥" written across it. The lettering is taller than the logo, so the margins leave room for it. */}
        <Link href="/" aria-label={t("homeLink")} className="mt-8 block pb-8 focus-visible:outline-none focus-visible:opacity-80 sm:mt-14 sm:pb-14">
          <FooterWordmark />
        </Link>
      </div>
    </footer>
  );
}
