"use client";

import { Link } from "@/i18n/navigation";
import { Globe, Mail, Phone, X, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@udo/ui/components/ui/button-variants";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { socialLinks } from "@/components/social-links";
import { useOpenAfterMount } from "@/hooks/useOpenAfterMount";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { MapPreview } from "@/components/MapPreview";
import { telHref } from "@udo/shared/company";
import type { SiteContacts } from "@/lib/contacts";

interface MobileMenuSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  links: { href: string; label: string; Icon: LucideIcon }[];
  contacts: SiteContacts;
}

const row =
  "flex min-h-12 items-center gap-3 rounded-xl px-4 text-base text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
/** Icons are plain, in the brand colour. */
const icon = "size-5 shrink-0 text-primary";
const sectionLabel = "px-4 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground";

export function MobileMenuSheet({ open, onOpenChange, links, contacts }: MobileMenuSheetProps) {
  const t = useTranslations("nav");
  const tHome = useTranslations("homeContact");
  const close = () => onOpenChange(false);
  const shown = useOpenAfterMount(open);
  return (
    <Sheet open={shown} onOpenChange={onOpenChange}>
      <SheetContent side="right" showCloseButton={false} className="w-full gap-0 border-l border-border p-0 sm:max-w-sm">
        {/* Header: title left, close right, both on the same centre line */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border pl-6 pr-2">
          <SheetTitle className="text-base font-semibold">{t("menu")}</SheetTitle>
          <SheetClose
            aria-label={t("closeMenu")}
            className="flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-5" aria-hidden="true" />
          </SheetClose>
        </div>
        <SheetDescription className="sr-only">{t("mainNav")}</SheetDescription>

        <div className="flex flex-1 flex-col overflow-y-auto">
          <nav className="flex flex-col gap-1 p-4" aria-label={t("mainNav")}>
            {links.map(({ href, label, Icon }) => (
              <Link key={href} href={href} onClick={close} className={`${row} font-medium`}>
                <Icon className={icon} strokeWidth={2} aria-hidden="true" />
                {label}
              </Link>
            ))}
            <Link href="/order" prefetch={false} onClick={close} className={buttonVariants({ variant: "primary", size: "lg", className: "mt-3" })}>
              {t("createDesign")}
            </Link>
          </nav>

          <div className="mt-auto flex flex-col gap-1 border-t border-border p-4">
            <p className={sectionLabel}>{t("contacts")}</p>
            {contacts.phones.map((phone) => (
              <a key={phone} href={telHref(phone)} className={row}>
                <Phone className={icon} strokeWidth={2} aria-hidden="true" />
                {phone}
              </a>
            ))}
            {contacts.emails.map((email) => (
              <a key={email} href={`mailto:${email}`} className={row}>
                <Mail className={icon} strokeWidth={2} aria-hidden="true" />
                {email}
              </a>
            ))}
            <div className="px-4 py-2">
              <MapPreview contacts={contacts} label={`${t("directionsOpen")}: ${contacts.address}`} className="aspect-[3/2] w-full" creditBelow />
              <p className="mt-3">{contacts.address}</p>
              <p className="mt-1 text-sm text-muted-foreground">{[tHome("visitNote"), contacts.hours].filter(Boolean).join("\u00a0· ")}</p>
            </div>

            <div className="mt-1 grid grid-cols-2 gap-x-1 gap-y-1">
              {socialLinks(contacts).map(({ href, label, Icon }) => (
                <a key={href} href={href} target="_blank" rel="noopener noreferrer" className={`${row} min-w-0 px-3 text-sm`}>
                  <Icon className={icon} />
                  {label}
                </a>
              ))}
            </div>

            <div className="mt-2 flex items-center justify-between gap-3 border-t border-border px-4 pt-3">
              <span className="flex items-center gap-3 text-base text-foreground">
                <Globe className={icon} strokeWidth={2} aria-hidden="true" />
                {t("language")}
              </span>
              <LanguageSwitcher />
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
