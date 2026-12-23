"use client";

import { useTranslations } from "next-intl";

import React, { useRef, useState } from "react";
import { GripVertical, Trash2, Type, Copy } from "lucide-react";
import { findPrintType, printTypeBg, type PrintLayer, type PrintTypeDef } from "@udo/shared";
import { usePrintTypes } from "@/lib/use-print-types";
import { CHECKER_LIGHT, INK_BLACK, readableInk } from "@/lib/canvas-colors";

export interface PrintTypePricingRow {
  id: string; print_type: string; size_label: string;
  size_min_cm: number; size_max_cm: number;
  qty_tiers: { min_qty: number; price_cents: number }[];
}

export type TextLayerPatch = Partial<Pick<PrintLayer,
  | "textContent" | "textFont" | "textColor" | "textFontSize" | "textAlign" | "textCurve"
  | "textTransform" | "textLetterSpacing" | "textLineHeight"
  | "textBold" | "textItalic" | "textOverflow"
  | "textBackgroundColor" | "textStrokeColor" | "textStrokeWidth"
  | "textBoxWidth" | "textBoxHeight" | "opacity" | "svgFillColor" | "svgStrokeColor"
>>;

function PrintTypeBadge({ typeId, small, types }: { typeId: string; small?: boolean; types: readonly PrintTypeDef[] }) {
  const t = findPrintType(typeId, types);
  return (
    <span className={`inline-flex items-center font-semibold rounded-full ${small ? "text-xs px-1.5 py-0.5" : "text-xs px-2 py-0.5"}`}
      style={{ color: t.color, backgroundColor: printTypeBg(t) }}>{t.label}</span>
  );
}

export interface LayersListProps {
  layers: PrintLayer[];
  activeSide: string;
  activeLayerId: string | null;
  onSelect: (id: string | null) => void;
  onDelete: (id: string) => void;
  onDuplicate?: (id: string) => void;
  onReorder: (layers: PrintLayer[]) => void;
  disabled?: boolean;
}

export default function LayersList({
  layers, activeSide, activeLayerId,
  onSelect, onDelete, onDuplicate, onReorder,
}: LayersListProps) {
  const t = useTranslations("editor");
  const printTypes = usePrintTypes();
  const sideLayers = layers.filter((l) => l.side === activeSide);
  const dragItem = useRef<number | null>(null);
  const [dropTarget, setDropTarget] = useState<number | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, idx: number, id: string) => {
    dragItem.current = idx; setDraggingId(id); e.dataTransfer.effectAllowed = "move";
  };
  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setDropTarget(e.clientY < rect.top + rect.height / 2 ? idx : idx + 1);
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const from = dragItem.current; const to = dropTarget;
    setDraggingId(null); setDropTarget(null); dragItem.current = null;
    if (from === null || to === null || from === to || from === to - 1) return;
    doReorder(from, to);
  };
  const handleDragEnd = () => { setDraggingId(null); setDropTarget(null); dragItem.current = null; };

  const touchDragIdx = useRef<number | null>(null);
  const touchGhost = useRef<{ x: number; y: number; text: string } | null>(null);
  const touchMoved = useRef(false);
  const [touchGhostState, setTouchGhostState] = useState<{ x: number; y: number; text: string } | null>(null);

  const onTouchStart = (e: React.TouchEvent, idx: number) => {
    touchDragIdx.current = idx; touchMoved.current = false; setDraggingId(sideLayers[idx].id);
    const l = sideLayers[idx]; 
    const ghost = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      text: l.kind === "text" ? (l.textContent ?? t("canvas.defaultText")) : (l.file?.name ?? t("layers.layer"))
    };
    touchGhost.current = ghost;
    setTouchGhostState(ghost);
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (touchDragIdx.current === null) return;
    touchMoved.current = true; e.preventDefault();
    const touch = e.touches[0];
    if (touchGhost.current) { 
      touchGhost.current.x = touch.clientX; 
      touchGhost.current.y = touch.clientY; 
      setTouchGhostState({ ...touchGhost.current });
    }
    const el = document.elementFromPoint(touch.clientX, touch.clientY);
    const item = el?.closest("[data-layer-idx]");
    if (item) {
      const targetIdx = parseInt(item.getAttribute("data-layer-idx") ?? "0", 10);
      const rect = item.getBoundingClientRect();
      setDropTarget(touch.clientY < rect.top + rect.height / 2 ? targetIdx : targetIdx + 1);
    }
  };
  const onTouchEnd = () => {
    touchGhost.current = null;
    setTouchGhostState(null);
    const from = touchDragIdx.current; const to = dropTarget;
    touchDragIdx.current = null; setDraggingId(null); setDropTarget(null);
    if (touchMoved.current && from !== null && to !== null && from !== to && from !== to - 1) doReorder(from, to);
  };

  const doReorder = (from: number, to: number) => {
    const ids = sideLayers.map((l) => l.id);
    const reordered = [...ids];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(to > from ? to - 1 : to, 0, moved);
    onReorder([...layers.filter((l) => l.side !== activeSide), ...reordered.map((id) => layers.find((l) => l.id === id)!)]);
  };

  if (sideLayers.length === 0) return null;

  return (
    <>
      {touchGhostState && (
        <div 
          className="fixed z-[9999] pointer-events-none opacity-90 bg-white border-2 border-primary rounded-xl px-3 py-2 text-xs font-semibold shadow-lg"
          style={{
            transform: 'translate(-50%, -50%)',
            left: `${touchGhostState.x}px`,
            top: `${touchGhostState.y}px`,
          }}
        >
          {touchGhostState.text}
        </div>
      )}
      <div onDrop={handleDrop} className="space-y-1">
      {dropTarget === 0 && <div className="h-0.5 bg-primary rounded-full mx-1" />}
      {sideLayers.map((layer, idx) => {
        const isActive = activeLayerId === layer.id;
        const isText = layer.kind === "text";

        return (
          <div key={layer.id} data-layer-idx={idx}>
            <div
              draggable onDragStart={(e) => handleDragStart(e, idx, layer.id)}
              onDragOver={(e) => handleDragOver(e, idx)} onDragEnd={handleDragEnd}
              onClick={() => onSelect(isActive ? null : layer.id)}
              role="button" tabIndex={0} aria-pressed={isActive}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
                e.preventDefault();
                onSelect(isActive ? null : layer.id);
              }}
              className={[
                "relative rounded-xl border cursor-pointer select-none transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                draggingId === layer.id ? "opacity-30 scale-95" : "",
                isActive
                  ? isText ? "border-violet-400 shadow-sm shadow-violet-100 bg-violet-50/50" : "border-primary shadow-sm bg-primary/5"
                  : "border-border bg-card hover:border-border/60 hover:shadow-sm",
              ].join(" ")}
            >
              <div className="flex items-center gap-0 p-2">
                <div className="flex items-center justify-center w-9 shrink-0 self-stretch text-muted-foreground/60 hover:text-muted-foreground cursor-grab active:cursor-grabbing transition-colors touch-none"
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => onTouchStart(e, idx)} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
                  <GripVertical className="size-3.5" />
                </div>
                <div className="size-10 rounded-lg overflow-hidden shrink-0 flex items-center justify-center border border-border/40"
                  style={{ background: isText && readableInk(layer.textColor ?? INK_BLACK, CHECKER_LIGHT) !== (layer.textColor ?? INK_BLACK) ? INK_BLACK : `repeating-conic-gradient(${CHECKER_LIGHT} 0% 25%, transparent 0% 50%) 0 0 / 8px 8px` }}>
                  {isText ? (
                    <svg width="40" height="40" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
                      <text x="50%" y="55%" dominantBaseline="middle" textAnchor="middle"
                        fontFamily={`'${layer.textFont ?? "Montserrat"}', sans-serif`}
                        fontSize="16" fill={layer.textColor ?? INK_BLACK}>
                        {(layer.textContent ?? "T").replace(/\n/g, " ").slice(0, 3)}
                      </text>
                    </svg>
                  ) : (
                    <img src={layer.url} alt="" className="size-full object-contain" />
                  )}
                </div>
                <div className="flex-1 min-w-0 px-2">
                  <p className="text-sm font-medium truncate leading-tight text-foreground">
                    {isText ? (layer.textContent?.replace(/\n/g, " ").slice(0, 24) || t("canvas.defaultText")) : layer.file?.name}
                  </p>
                  <div className="flex items-center gap-1 mt-0.5">
                    {isText ? (
                      <span className="inline-flex items-center gap-0.5 text-xs px-1.5 py-0.5 rounded-full font-semibold bg-violet-100 text-violet-700">
                        <Type className="size-2.5" /> {t("tabs.text")}
                      </span>
                    ) : (
                      <PrintTypeBadge typeId={layer.type} small types={printTypes} />
                    )}
                  </div>
                </div>
                <div className="flex items-center shrink-0" onPointerDown={(e) => e.stopPropagation()}>
                  {onDuplicate && (
                    <button type="button" onClick={(e) => { e.stopPropagation(); onDuplicate(layer.id); }} title={t("toolbar.duplicate")} aria-label={t("toolbar.duplicate")}
                      className="flex size-11 items-center justify-center rounded-lg text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring hover:text-primary hover:bg-primary/10 transition-all">
                      <Copy className="size-4" />
                    </button>
                  )}
                  <button type="button" onClick={(e) => { e.stopPropagation(); onDelete(layer.id); }} aria-label={t("canvas.deleteLayer")}
                    className="flex size-11 items-center justify-center rounded-lg text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring hover:text-destructive hover:bg-destructive/10 transition-all">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
              {isActive && <div className={`absolute left-0 top-2 bottom-2 w-0.5 rounded-full ${isText ? "bg-violet-500" : "bg-primary"}`} />}
            </div>

            {dropTarget === idx + 1 && <div className="h-0.5 bg-primary rounded-full mx-1 mt-1" />}
          </div>
        );
      })}
      <div className="h-3" onDragOver={(e) => { e.preventDefault(); setDropTarget(sideLayers.length); }} />
    </div>
    </>
  );
}
