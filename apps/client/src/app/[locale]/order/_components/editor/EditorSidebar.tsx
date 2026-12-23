"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { Layers, LayoutList, Pencil, Type, Upload } from "lucide-react";
import { type SidebarTabId } from "@udo/shared";
import { cn } from "@/lib/utils";

const TABS: { id: SidebarTabId; Icon: React.ElementType }[] = [
  { id: "upload", Icon: Upload },
  { id: "text", Icon: Type },
  { id: "prints", Icon: Layers },
  { id: "draw", Icon: Pencil },
  { id: "layers", Icon: LayoutList },
];

export interface EditorToolsProps {
  activeTab: SidebarTabId | null;
  onTabChange: (tab: SidebarTabId | null) => void;
  layerCount?: number;
  /** "rail" is the column on desktop, "bar" the row at the bottom of a phone. */
  orientation: "rail" | "bar";
}

/** The five design tools, as a column on desktop and a row on phones. */
export default function EditorTools({ activeTab, onTabChange, layerCount = 0, orientation }: EditorToolsProps) {
  const t = useTranslations("editor");
  return (
    <nav
      data-tour="tools"
      aria-label={t("tabs.toolsLabel")}
      className={orientation === "rail" ? "flex flex-col gap-1 p-2" : "mx-auto grid w-full max-w-lg grid-cols-5 gap-1 px-2 py-1.5"}
    >
      {TABS.map(({ id, Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            data-tour={id === "layers" ? "layers" : undefined}
            aria-pressed={isActive}
            onClick={() => onTabChange(isActive ? null : id)}
            className={cn(
              "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 text-xs font-medium transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]",
              isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <span className="relative">
              <Icon className="size-5" aria-hidden="true" />
              {id === "layers" && layerCount > 0 && (
                <span className="absolute -right-3 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold leading-none text-primary-foreground">
                  {layerCount > 9 ? "9+" : layerCount}
                </span>
              )}
            </span>
            <span className="max-w-full truncate">{t(`tabs.${id}`)}</span>
          </button>
        );
      })}
    </nav>
  );
}
