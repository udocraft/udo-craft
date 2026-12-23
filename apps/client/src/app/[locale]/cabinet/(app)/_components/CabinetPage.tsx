"use client";

import * as React from "react";
import { ChevronLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@udo/ui/components/ui/button-variants";
import { cn } from "@/lib/utils";

interface Tab<T extends string> {
  key: T;
  label: string;
  badge?: number;
}

interface CabinetPageProps<T extends string> {
  title: string;
  subtitle?: React.ReactNode;
  /** Shows a back arrow to this route. */
  backHref?: string;
  backLabel?: string;
  /** Status badge or similar, shown next to the title. */
  status?: React.ReactNode;
  actions?: React.ReactNode;
  tabs?: Tab<T>[];
  tab?: T;
  onTabChange?: (tab: T) => void;
  /** Content that manages its own scrolling (the chat) fills the page instead. */
  fill?: boolean;
  children: React.ReactNode;
}

/** Number of unread messages, the same everywhere in the account. */
export function UnreadBadge({ count, className }: { count: number; className?: string }) {
  return (
    <span className={cn("flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold tabular-nums text-primary-foreground", className)}>
      {count > 99 ? "99+" : count}
    </span>
  );
}

/** Nothing here yet, or it could not be loaded: what happened and the next step. */
export function CabinetNotice({ icon: Icon, text, retryLabel, onRetry, children }: { icon: React.ElementType; text: string; retryLabel?: string; onRetry?: () => void; children?: React.ReactNode }) {
  return (
    <div role={onRetry ? "alert" : undefined} className="flex flex-col items-center gap-4 py-16 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><Icon className="size-6" aria-hidden="true" /></div>
      <p className="max-w-sm text-sm text-muted-foreground">{text}</p>
      {onRetry && <Button variant="outline" onClick={onRetry}>{retryLabel}</Button>}
      {children}
    </div>
  );
}

/** Rows of a list that is still loading. */
export function CabinetListSkeleton() {
  return (
    <div aria-busy="true" className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-4">
          <div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-1/3" /></div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Page template for every cabinet screen: header, optional tabs, scrolling content. */
export function CabinetPage<T extends string = string>({
  title,
  subtitle,
  backHref,
  backLabel,
  status,
  actions,
  tabs,
  tab,
  onTabChange,
  fill,
  children,
}: CabinetPageProps<T>) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="shrink-0 border-b border-border bg-card">
        {/* h-14 matches the sidebar header, so both header lines meet. */}
        <div className="flex h-14 items-center gap-3 px-4 md:px-6">
          {backHref && (
            <Link
              href={backHref}
              aria-label={backLabel}
              className={buttonVariants({ variant: "ghost", size: "icon", className: "-ml-2.5" })}
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </Link>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="truncate text-base font-semibold leading-tight tracking-tight">{title}</h1>
              {status}
            </div>
            {subtitle && <p className="truncate text-xs leading-snug text-muted-foreground">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
        {tabs && tab !== undefined && onTabChange && (
          <nav className="flex gap-6 overflow-x-auto border-t border-border px-4 md:px-6" aria-label={title}>
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onTabChange(item.key)}
                aria-current={tab === item.key ? "page" : undefined}
                className={cn(
                  "relative flex h-11 min-w-11 items-center justify-center gap-2 rounded-sm text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  tab === item.key
                    ? "text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
                {!!item.badge && (
                  <UnreadBadge count={item.badge} />
                )}
              </button>
            ))}
          </nav>
        )}
      </div>
      <div className={cn("min-h-0 flex-1", fill ? "flex flex-col overflow-hidden" : "overflow-y-auto")}>{children}</div>
    </div>
  );
}
