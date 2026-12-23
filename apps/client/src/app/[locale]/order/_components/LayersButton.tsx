"use client";

import React, { useEffect, useRef } from "react";
import { Layers, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

interface LayersButtonProps {
  count: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Desktop: the list opens above the button. Phones show it in their own panel. */
  children?: React.ReactNode;
}

/** Floating button in the corner of the canvas that opens the list of layers. */
export function LayersButton({ count, open, onOpenChange, children }: LayersButtonProps) {
  const t = useTranslations("editor");
  const panelRef = useRef<HTMLElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const label = t("tabs.layers");

  useEffect(() => {
    if (open) panelRef.current?.focus({ preventScroll: true });
  }, [open]);

  const close = () => {
    onOpenChange(false);
    rootRef.current?.querySelector<HTMLElement>("[data-tour=layers]")?.focus();
  };

  return (
    <div ref={rootRef} className="absolute bottom-3 right-3 z-20 flex flex-col items-end gap-2 xl:bottom-6 xl:right-6">
      {open && children && (
        <section
          ref={panelRef} tabIndex={-1} aria-label={label}
          onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } }}
          className="flex max-h-[min(26rem,60vh)] w-80 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl outline-none animate-in fade-in-0 zoom-in-95 origin-bottom-right duration-150 motion-reduce:animate-none"
        >
          <div className="flex items-center justify-between pl-4 pr-1.5 pt-1.5">
            <h2 className="text-base font-semibold">{label}</h2>
            <Button type="button" variant="ghost" size="icon" aria-label={t("common.close")} onClick={close}><X className="size-4" aria-hidden="true" /></Button>
          </div>
          <div className="min-h-0 overflow-y-auto">{children}</div>
        </section>
      )}
      <Button
        type="button" variant="outline" data-tour="layers" aria-expanded={open} aria-label={`${label}: ${count}`}
        className="rounded-full bg-card px-3.5 shadow-md tabular-nums transition-transform active:scale-[0.97]"
        onClick={() => onOpenChange(!open)}
      >
        <Layers className="size-4" aria-hidden="true" />
        <span className="max-lg:hidden">{label}</span>
        {count > 0 && <span aria-hidden="true"><span className="max-lg:hidden">· </span>{count}</span>}
      </Button>
    </div>
  );
}
