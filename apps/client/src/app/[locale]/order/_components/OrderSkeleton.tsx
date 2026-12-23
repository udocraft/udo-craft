"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Skeleton } from "@udo/ui/components/ui/skeleton";

type Screen = "catalogue" | "checkout" | "studio";

/** What /order opens on: a product, a cart line to edit or a shared design goes straight to the studio. */
function useScreen(): Screen {
  const params = useSearchParams();
  if (params.get("add") === "1") return "catalogue";
  return ["product", "edit", "share"].some((key) => params.has(key)) ? "studio" : "catalogue";
}

export function OrderSkeletonForUrl({ checkout = false }: { checkout?: boolean }) {
  const screen = useScreen();
  return <OrderSkeleton screen={checkout && screen === "catalogue" ? "checkout" : screen} />;
}

/** Placeholder with the layout of the screen that is loading, so nothing jumps when it arrives. */
export function OrderSkeleton({ screen = "catalogue" }: { screen?: Screen }) {
  if (screen === "studio") return <StudioSkeleton />;
  return (
    <div aria-busy="true" className="min-h-dvh bg-background">
      <div className="flex h-14 items-center justify-between border-b border-border/70 px-4">
        <Skeleton className="size-11 rounded-full" />
        <div className="flex items-center gap-1.5">
          <Skeleton className="size-7 rounded-full" />
          <Skeleton className="h-px w-4 sm:w-8" />
          <Skeleton className="size-7 rounded-full" />
        </div>
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>
      <div className="px-4 py-6">{screen === "checkout" ? <CheckoutBody /> : <CatalogueBody />}</div>
    </div>
  );
}

function CatalogueBody() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-5 w-full max-w-sm" />
      </div>
      <div className="flex gap-2 overflow-hidden">
        {["w-12", "w-20", "w-24", "w-20", "w-28"].map((width, i) => (
          <Skeleton key={i} className={`h-7 shrink-0 rounded-full ${width}`} />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i}>
            <Skeleton className="aspect-[4/5] rounded-2xl" />
            <div className="space-y-2 pt-3">
              <Skeleton className="h-4 w-16 rounded-full" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return <div className="space-y-4 rounded-card border border-border bg-card p-5 sm:p-6">{children}</div>;
}

function CheckoutBody() {
  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div>
        <Skeleton className="mb-4 h-7 w-40" />
        <div className="space-y-4">
          {[3, 2].map((fields) => (
            <Panel key={fields}>
              <Skeleton className="h-7 w-44" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {Array.from({ length: fields }, (_, i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-11 rounded-xl" />
                  </div>
                ))}
              </div>
            </Panel>
          ))}
        </div>
      </div>
      <div className="hidden lg:block">
        <Panel>
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-14" />
          <Skeleton className="h-5" />
          <Skeleton className="h-7" />
          <Skeleton className="h-13 rounded-full" />
        </Panel>
      </div>
    </div>
  );
}

function StudioSkeleton() {
  return (
    <div aria-busy="true" className="fixed inset-0 flex flex-col bg-background">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card px-3">
        <Skeleton className="size-9 rounded-full" />
        <Skeleton className="h-11 w-20 rounded-full sm:w-48" />
        <Skeleton className="h-9 w-24 rounded-full" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="hidden w-20 shrink-0 flex-col items-center gap-6 border-r border-border bg-card py-5 lg:flex">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="size-10" />)}
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center bg-muted/40 p-8">
          <Skeleton className="aspect-[4/5] h-full max-h-[34rem] max-w-full rounded-2xl" />
        </div>
        <div className="flex shrink-0 flex-col justify-between bg-card lg:w-[300px] lg:border-l lg:border-border xl:w-[340px]">
          <div className="hidden space-y-4 p-5 lg:block">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-11 rounded-full" />
            <Skeleton className="h-24" />
          </div>
          <div className="flex justify-around border-t border-border py-3 lg:hidden">
            {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="size-10" />)}
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-border px-4 py-3">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-11 w-32 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
