"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FileImage, LogOut, Menu, MessageCircle, Package, Settings } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { BrandLogoFull } from "@/components/brand-logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { LogoLoader } from "@udo/ui";
import { cn } from "@/lib/utils";
import { UnreadBadge } from "./CabinetPage";
import { CabinetProvider, useCabinet } from "../_lib/cabinet";

function Spinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <LogoLoader />
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations("cabinet");
  const pathname = usePathname();
  const { user, totalUnread, logout } = useCabinet();

  const items = [
    { href: "/cabinet", label: t("nav.orders"), icon: Package, active: pathname === "/cabinet" || pathname.startsWith("/cabinet/orders"), badge: 0 },
    { href: "/cabinet/messages", label: t("nav.messages"), icon: MessageCircle, active: pathname.startsWith("/cabinet/messages"), badge: totalUnread },
    { href: "/cabinet/prints", label: t("prints.title"), icon: FileImage, active: pathname.startsWith("/cabinet/prints"), badge: 0 },
    { href: "/cabinet/settings", label: t("settings"), icon: Settings, active: pathname.startsWith("/cabinet/settings"), badge: 0 },
  ];

  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border pl-4 pr-2">
        <Link href="/" aria-label="U:DO" onClick={onNavigate} className="flex min-h-11 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <BrandLogoFull className="h-6 w-auto text-primary" color="var(--color-primary)" />
        </Link>
        <LanguageSwitcher />
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-2" aria-label={t("nav.menu")}>
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={item.active ? "page" : undefined}
            className={cn(
              "flex h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              item.active ? "bg-primary/5 font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            )}
          >
            <item.icon className={cn("size-4 shrink-0", item.active ? "text-primary" : "text-muted-foreground")} />
            <span className="truncate">{item.label}</span>
            {item.badge > 0 && (
              <UnreadBadge count={item.badge} className="ml-auto" />
            )}
          </Link>
        ))}
      </nav>
      <div className="shrink-0 space-y-1 border-t border-border p-2">
        <p className="truncate px-2.5 py-1 text-xs text-muted-foreground" title={user.email}>{user.email}</p>
        <Button variant="ghost" className="w-full justify-start gap-2.5 rounded-lg px-2.5 font-normal text-muted-foreground" onClick={logout}>
          <LogOut aria-hidden="true" />
          {t("logout")}
        </Button>
      </div>
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const t = useTranslations("cabinet");
  const [open, setOpen] = useState(false);

  return (
    <div className="flex overflow-hidden bg-background" style={{ height: "100dvh" }}>
      <aside className="hidden w-60 shrink-0 border-r border-border md:block">
        <SidebarContent />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-card px-3 md:hidden">
          <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label={t("nav.menu")}>
            <Menu className="size-5" aria-hidden="true" />
          </Button>
          <Link href="/" aria-label="U:DO" className="mr-auto flex min-h-11 items-center">
            <BrandLogoFull className="h-5 w-auto text-primary" color="var(--color-primary)" />
          </Link>
          <LanguageSwitcher />
        </header>
        <main id="main" className="min-h-0 flex-1">{children}</main>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-64 gap-0 p-0" showCloseButton={false}>
          <SheetTitle className="sr-only">{t("nav.menu")}</SheetTitle>
          <SidebarContent onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}

/** Shared account layout: sidebar on desktop, drawer on mobile. */
export function CabinetShell({ children }: { children: React.ReactNode }) {
  return (
    <CabinetProvider fallback={<Spinner />}>
      <Frame>{children}</Frame>
    </CabinetProvider>
  );
}
