"use client";

import { useEffect, useState } from "react";
import type { NpOption } from "@udo/shared/integrations/nova-poshta";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const DELAY_MS = 300;

function Search({ id, label, placeholder, value, params, minLength, disabled, onChange }: {
  id: string;
  label: string;
  placeholder: string;
  value: NpOption | null;
  /** Query string without `q`. */
  params: string;
  minLength: number;
  disabled?: boolean;
  onChange: (value: NpOption | null) => void;
}) {
  const [text, setText] = useState(value?.label ?? "");
  const [options, setOptions] = useState<NpOption[]>([]);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "loading" | "empty" | "error">("idle");

  useEffect(() => { setText(value?.label ?? ""); }, [value]);

  useEffect(() => {
    if (!open || disabled || text.trim().length < minLength || text === value?.label) { setOptions([]); setState("idle"); return; }
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      setState("loading");
      try {
        const res = await fetch(`/api/erp/nova-poshta/warehouses?${params}&q=${encodeURIComponent(text.trim())}`, { signal: abort.signal });
        if (!res.ok) throw new Error();
        const found: NpOption[] = (await res.json()).options;
        setOptions(found);
        setState(found.length ? "idle" : "empty");
      } catch {
        if (!abort.signal.aborted) { setOptions([]); setState("error"); }
      }
    }, DELAY_MS);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [text, open, disabled, params, minLength, value]);

  const note = { idle: null, loading: "Шукаємо…", empty: "Нічого не знайдено", error: "Нова пошта не відповідає. Спробуйте ще раз" }[state];
  return (
    <div className="relative space-y-1.5" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setOpen(false); setText(value?.label ?? ""); } }}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id} value={text} placeholder={placeholder} disabled={disabled} autoComplete="off"
        onFocus={() => setOpen(true)} onChange={(e) => { setText(e.target.value); setOpen(true); }}
        onKeyDown={(e) => { if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); } }}
      />
      {open && (options.length > 0 || note) && (
        <ul className="absolute z-50 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-border bg-popover p-1 text-sm shadow-md">
          {note && <li className="px-2 py-1.5 text-muted-foreground" role="status">{note}</li>}
          {options.map((option) => (
            <li key={option.ref}>
              <button
                type="button" className={cn("w-full rounded-md px-2 py-1.5 text-left hover:bg-muted focus-visible:bg-muted focus-visible:outline-none")}
                onClick={() => { onChange(option); setText(option.label); setOpen(false); }}
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** City and branch search for the sender's settings and for waybills. */
export function NovaPoshtaPicker({ idPrefix, city, warehouse, onChange }: {
  idPrefix: string;
  city: NpOption | null;
  warehouse: NpOption | null;
  onChange: (city: NpOption | null, warehouse: NpOption | null) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Search
        id={`${idPrefix}-city`} label="Місто" placeholder="Почніть вводити назву" value={city} params="type=cities" minLength={2}
        onChange={(next) => onChange(next, null)}
      />
      <Search
        key={city?.ref ?? "none"} id={`${idPrefix}-warehouse`} label="Відділення" placeholder={city ? "Номер або вулиця" : "Спочатку оберіть місто"}
        value={warehouse} params={`type=warehouses&city=${city?.ref ?? ""}`} minLength={0} disabled={!city}
        onChange={(next) => onChange(city, next)}
      />
    </div>
  );
}
