"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface MobileSheetProps {
  title: string;
  onClose: () => void;
  /** Height of the whole editor in px: the panel takes a share of it. */
  editorHeight: number;
  /** Fill the column instead (phone held sideways, where the panel sits next to the garment). */
  fill?: boolean;
  /** Fit the content up to the half height, e.g. for the settings of a layer. */
  fit?: boolean;
  /** Move focus into the panel when it opens. Off when it opens from a touch on the canvas. */
  autoFocus?: boolean;
  /** Leave out "Done" in the title row when the bar under the panel has it. */
  hideDone?: boolean;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

const HALF = 0.46;
const TALL = 0.64;
/** A drag shorter than this leaves the height as it was. */
const DRAG_PX = 36;

/**
 * Panel under the garment on phones. It is part of the layout and not an overlay: the garment
 * shrinks to stay visible above it. Drag the handle, or use its button, to switch heights.
 */
export default function MobileSheet({ title, onClose, editorHeight, fill, fit, autoFocus, hideDone, actions, children }: MobileSheetProps) {
  const t = useTranslations("editor");
  const [tall, setTall] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ y: number; height: number } | null>(null);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (autoFocus) ref.current?.focus({ preventScroll: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rest = Math.round(editorHeight * (tall ? TALL : HALF));
  const height = drag === null ? rest : Math.max(96, Math.min(editorHeight * TALL, rest - drag));
  const Icon = tall ? ChevronsDownUp : ChevronsUpDown;

  const endDrag = () => {
    if (!start.current) return;
    const moved = drag ?? 0;
    start.current = null;
    setDrag(null);
    if (moved > DRAG_PX) {
      if (tall && moved < editorHeight * 0.3) setTall(false);
      else onClose();
    } else if (moved < -DRAG_PX && !fit) setTall(true);
  };

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onClose();
      }}
      className={cn(
        "flex min-h-0 flex-col border-t border-border bg-card outline-none",
        fill ? "flex-1 border-t-0" : "shrink-0 rounded-t-2xl",
        drag === null && "transition-[height,max-height] duration-slow ease-out motion-reduce:transition-none",
      )}
      style={fill ? undefined : fit && drag === null ? { maxHeight: rest } : { height }}
    >
      <div
        className={cn("shrink-0 select-none", !fill && "touch-none")}
        onPointerDown={(e) => {
          if (fill || (e.target as HTMLElement).closest("button")) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = { y: e.clientY, height: rest };
        }}
        onPointerMove={(e) => {
          if (start.current) setDrag(e.clientY - start.current.y);
        }}
        onPointerUp={endDrag}
        onPointerCancel={() => { start.current = null; setDrag(null); }}
      >
        {!fill && <div className="mx-auto mt-2 h-1 w-9 rounded-full bg-muted-foreground/40" aria-hidden="true" />}
        <div className="mx-auto flex w-full max-w-2xl items-center gap-1 pl-4 pr-2">
          <h2 className="min-w-0 flex-1 truncate py-3 text-base font-semibold">{title}</h2>
          {actions}
          {!fill && !fit && (
            <Button
              type="button" variant="ghost" size="icon"
              aria-label={t(tall ? "common.collapse" : "common.expand")}
              aria-expanded={tall}
              onClick={() => setTall((v) => !v)}
            >
              <Icon className="size-4" aria-hidden="true" />
            </Button>
          )}
          {!hideDone && (
            <Button type="button" variant="ghost" className="px-3 font-semibold text-primary" onClick={onClose}>
              {t("common.done")}
            </Button>
          )}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-2xl">{children}</div>
      </div>
    </section>
  );
}
