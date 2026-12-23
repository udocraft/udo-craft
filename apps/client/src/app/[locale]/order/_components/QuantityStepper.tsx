"use client";

import React, { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { MAX_QUANTITY, parseQuantity } from "../_lib/variantPick";

/** Minus, a field to type in, plus. The field may be empty while typing; it goes back to one after. */
export function QuantityStepper({ value, onChange, disabled }: { value: number; onChange: (value: number) => void; disabled?: boolean }) {
  const t = useTranslations("editor");
  const [text, setText] = useState<string | null>(null);

  return (
    <div className="flex h-11 items-center rounded-lg border border-border focus-within:ring-2 focus-within:ring-ring">
      <Button type="button" variant="ghost" size="icon" aria-label={t("qty.decrease")} disabled={disabled || value <= 1} onClick={() => onChange(value - 1)}>
        <Minus className="size-4" aria-hidden="true" />
      </Button>
      <input
        type="text" inputMode="numeric" aria-label={t("common.qty")} disabled={disabled}
        value={text ?? String(value)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const next = parseQuantity(e.target.value);
          setText(next ? String(next) : "");
          if (next) onChange(next);
        }}
        onBlur={() => {
          if (text === "") onChange(1);
          setText(null);
        }}
        className="h-full w-14 bg-transparent text-center text-base font-semibold tabular-nums outline-none disabled:opacity-50"
      />
      <Button type="button" variant="ghost" size="icon" aria-label={t("qty.increase")} disabled={disabled || value >= MAX_QUANTITY} onClick={() => onChange(value + 1)}>
        <Plus className="size-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
