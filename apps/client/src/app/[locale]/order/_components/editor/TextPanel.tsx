"use client";

import { useTranslations } from "next-intl";

import React, { useState } from "react";
import { Search, Type } from "lucide-react";
import { TEXT_COMPOSITIONS, type TextComposition, type PrintLayer } from "@udo/shared";

// ── Types ─────────────────────────────────────────────────────────────────

export type TextLayerPatch = Partial<
  Pick<
    PrintLayer,
    | "textContent"
    | "textFont"
    | "textColor"
    | "textFontSize"
    | "textAlign"
    | "textCurve"
    | "textTransform"
    | "textLetterSpacing"
    | "textLineHeight"
    | "textBold"
    | "textItalic"
    | "textOverflow"
    | "textBackgroundColor"
    | "textStrokeColor"
    | "textStrokeWidth"
    | "textBoxWidth"
    | "textBoxHeight"
    | "opacity"
    | "svgFillColor"
    | "svgStrokeColor"
  >
>;

export interface TextPanelProps {
  onAddTextLayer: () => void;
  onAddComposition: (c: TextComposition) => void;
}

// ── Main component ────────────────────────────────────────────────────────

export default function TextPanel({ onAddTextLayer, onAddComposition }: TextPanelProps) {
  const t = useTranslations("editor");
  const [search, setSearch] = useState("");
  const filtered = TEXT_COMPOSITIONS.filter(
    (c) => !search || c.label.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Add text box button */}
      <div className="px-4 pt-1 pb-3">
        <button
          type="button"
          onClick={onAddTextLayer}
          className="w-full flex items-center justify-center min-h-11 gap-2 py-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Type className="size-4" />
          {t("textPanel.add")}
        </button>
      </div>

      {/* Search */}
      <div className="px-4 pb-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            type="search"
            aria-label={t("textPanel.search")}
            placeholder={t("textPanel.search")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 w-full pl-9 pr-3 text-base md:text-sm rounded-lg border border-input bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>
      </div>

      {/* Compositions grid */}
      <div className="px-4 pb-4 grid grid-cols-2 gap-2 sm:max-lg:grid-cols-3">
        {filtered.map((comp) => (
          <button
            key={comp.id}
            type="button"
            onClick={() => onAddComposition(comp)}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-border bg-muted/30 hover:border-primary hover:bg-primary/5 transition-all p-3 min-h-[80px] text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {/* A picture of the print in its own colours; the label below names it. */}
            <span
              aria-hidden="true"
              style={{
                fontFamily: comp.layers[0].textFont,
                fontSize: Math.min(comp.layers[0].textFontSize / 3, 18),
                fontWeight: comp.layers[0].textBold ? 700 : 400,
                fontStyle: comp.layers[0].textItalic ? "italic" : "normal",
                color: comp.layers[0].textColor,
                lineHeight: 1.2,
              }}
              className="truncate w-full"
            >
              {comp.layers[0].textContent}
            </span>
            {comp.layers[1] && (
              <span
                aria-hidden="true"
                style={{
                  fontFamily: comp.layers[1].textFont,
                  fontSize: Math.min(comp.layers[1].textFontSize / 4, 12),
                  color: comp.layers[1].textColor,
                }}
                className="truncate w-full text-xs"
              >
                {comp.layers[1].textContent}
              </span>
            )}
            <span className="text-xs text-muted-foreground mt-1">{comp.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
