"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, Eye, HelpCircle, Loader2, Redo2, Share2, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type EditorLayout = "desktop" | "phone" | "sideways";

/**
 * Size of the area that is really visible. On iOS the on-screen keyboard covers the page
 * instead of resizing it, so a fixed editor would hide the field being typed in.
 */
export function useVisibleArea(): { height: number; top: number } {
  const [area, setArea] = useState(() => ({ height: window.innerHeight, top: 0 }));
  useEffect(() => {
    const viewport = window.visualViewport;
    const update = () => {
      if (viewport && viewport.scale > 1.01) return; // pinch-zoomed, not a keyboard
      setArea({
        height: Math.round(viewport?.height ?? window.innerHeight),
        top: Math.round(viewport?.offsetTop ?? 0),
      });
    };
    update();
    window.addEventListener("resize", update);
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("resize", update);
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
    };
  }, []);
  return area;
}

interface CustomizerLayoutProps {
  layout: EditorLayout;
  area: { height: number; top: number };
  productName: string;
  onClose: () => void;
  mode: "edit" | "preview";
  onModeChange: (mode: "edit" | "preview") => void;
  /** Undo and redo are left out for people who can only view the design. */
  history?: { canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void };
  onShare: () => void;
  shareLabel: string;
  onHelp: () => void;
  /** Desktop: tool column, and the open tool next to it. */
  rail: React.ReactNode;
  toolPanel: React.ReactNode;
  /** Desktop: product options or the settings of the selected layer. */
  sidePanel: React.ReactNode;
  /** Phones: what sits under the garment: tools or an open panel. */
  dock: React.ReactNode;
  /** Price and the main button, always on screen. */
  buyBar: React.ReactNode;
  canvas: React.ReactNode;
  addingToCart: boolean;
  removingBg?: boolean;
  onCancelRemoveBg?: () => void;
}

export function CustomizerLayout({
  layout, area, productName, onClose, mode, onModeChange, history, onShare, shareLabel, onHelp,
  rail, toolPanel, sidePanel, dock, buyBar, canvas, addingToCart, removingBg, onCancelRemoveBg,
}: CustomizerLayoutProps) {
  const t = useTranslations("editor");
  const desktop = layout === "desktop";

  return (
    <div className="fixed inset-x-0 z-[9999] flex flex-col bg-background" style={{ top: area.top, height: area.height }}>
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card px-1.5 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:gap-2 lg:px-3">
        <div className="flex min-w-0 items-center gap-1">
          <Button type="button" variant="ghost" size="icon" aria-label={t("common.back")} title={t("common.back")} onClick={onClose}>
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Button>
          <p className="hidden min-w-0 truncate text-sm font-semibold sm:block">{productName}</p>
        </div>

        <div className="flex items-center gap-1 lg:gap-3">
          {history && (
            <div className="flex items-center">
              <Button type="button" variant="ghost" size="icon" aria-label={t("canvas.undo")} title={t("canvas.undoTitle")} disabled={!history.canUndo || mode === "preview"} onClick={history.onUndo}>
                <Undo2 className="size-5" aria-hidden="true" />
              </Button>
              <Button type="button" variant="ghost" size="icon" aria-label={t("canvas.redo")} title={t("canvas.redoTitle")} disabled={!history.canRedo || mode === "preview"} onClick={history.onRedo}>
                <Redo2 className="size-5" aria-hidden="true" />
              </Button>
            </div>
          )}
          <div data-tour="mode" role="group" aria-label={t("mode.label")} className="hidden items-center rounded-full bg-muted p-0.5 sm:inline-flex">
            {(["edit", "preview"] as const).map((id) => (
              <button
                key={id} type="button" aria-pressed={mode === id} onClick={() => onModeChange(id)}
                className={cn("h-11 min-w-[84px] rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  mode === id ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
              >
                {t(`mode.${id}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end">
          <Button
            type="button" variant="ghost" size="icon" data-tour="mode" aria-label={t("mode.preview")} aria-pressed={mode === "preview"}
            className={cn("sm:hidden", mode === "preview" && "bg-foreground text-background hover:bg-foreground hover:text-background")}
            onClick={() => onModeChange(mode === "preview" ? "edit" : "preview")}
          >
            <Eye className="size-5" aria-hidden="true" />
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label={t("tour.replay")} title={t("tour.replay")} onClick={onHelp}>
            <HelpCircle className="size-5" aria-hidden="true" />
          </Button>
          {desktop ? (
            <Button type="button" variant="outline" className="ml-1" onClick={onShare}><Share2 className="size-4" aria-hidden="true" /> {shareLabel}</Button>
          ) : (
            <Button type="button" variant="ghost" size="icon" aria-label={shareLabel} title={shareLabel} onClick={onShare}><Share2 className="size-5" aria-hidden="true" /></Button>
          )}
        </div>
      </header>

      {/* The canvas keeps its place in the tree in every layout, so rotating a tablet does not reset it. */}
      <div className={cn("flex min-h-0 flex-1", layout === "phone" && "flex-col")}>
        <div key="left" className={cn("min-h-0", desktop ? "flex" : "hidden")}>
          {desktop && (
            <>
              <div className="w-20 shrink-0 overflow-y-auto border-r border-border bg-card">{rail}</div>
              {toolPanel}
            </>
          )}
        </div>
        <main key="stage" className="flex min-h-0 min-w-0 flex-1 flex-col bg-muted/40">{canvas}</main>
        <aside
          key="side"
          className={cn("flex min-h-0 flex-col bg-card",
            desktop && "w-[280px] shrink-0 border-l border-border xl:w-[320px]",
            layout === "sideways" && "w-[46%] max-w-sm shrink-0 border-l border-border",
            layout === "phone" && "max-h-full shrink-0")}
        >
          {desktop ? <div className="min-h-0 flex-1 overflow-y-auto">{sidePanel}</div> : dock}
          {buyBar}
        </aside>
      </div>

      {addingToCart && (
        <div role="status" className="absolute inset-0 z-10 flex items-center justify-center bg-background/60 backdrop-blur-sm">
          <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-card px-5 py-3.5 text-sm font-semibold shadow-xl">
            <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
            {t("common.adding")}
          </div>
        </div>
      )}
      {removingBg && (
        <div role="status" className="absolute inset-0 z-10 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm">
          <div className="flex max-w-sm flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-6 text-center shadow-xl">
            <Loader2 className="size-8 animate-spin text-primary" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-base font-semibold">{t("layout.removeBgTitle")}</p>
              <p className="text-sm text-muted-foreground">{t("layout.removeBgText")}</p>
            </div>
            {onCancelRemoveBg && <Button type="button" variant="outline" className="mt-2" onClick={onCancelRemoveBg}>{t("common.cancel")}</Button>}
          </div>
        </div>
      )}
    </div>
  );
}
