"use client";

import { useId, useRef, useState } from "react";
import { ImageIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_MB = 5;

/** One photo with a preview: choose, replace, remove. */
export function SampleImageField({ label, hint, value, onChange, onBusy }: {
  label: string;
  hint?: string;
  value: string | null;
  onChange: (url: string | null) => void;
  /** Tells the form to wait with saving. */
  onBusy?: (busy: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File) => {
    if (!TYPES.includes(file.type)) { toast.error("Підійде JPG, PNG або WebP"); return; }
    if (file.size > MAX_MB * 1024 * 1024) { toast.error(`Фото більше за ${MAX_MB} МБ`); return; }
    setUploading(true);
    onBusy?.(true);
    try {
      const body = new FormData();
      body.append("files", file);
      const res = await fetch("/api/upload", { method: "POST", body });
      const url = res.ok ? (await res.json()).results?.[0]?.url : null;
      if (!url) throw new Error();
      onChange(url);
    } catch {
      toast.error("Не вдалося завантажити фото");
    } finally {
      setUploading(false);
      onBusy?.(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="flex items-center gap-4">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted">
          {uploading ? (
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          ) : value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="size-full object-cover" />
          ) : (
            <ImageIcon className="size-5 text-muted-foreground" />
          )}
        </div>
        <div className="space-y-1.5">
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={uploading} aria-describedby={hint ? hintId : undefined} onClick={() => input.current?.click()}>
              {value ? "Замінити" : "Додати фото"}
            </Button>
            {value && <Button type="button" variant="ghost" size="sm" disabled={uploading} onClick={() => onChange(null)}>Прибрати</Button>}
          </div>
          {hint && <p id={hintId} className="text-xs text-muted-foreground">{hint}</p>}
        </div>
      </div>
      <input
        ref={input} type="file" accept={TYPES.join(",")} className="hidden"
        onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void upload(file); }}
      />
    </div>
  );
}
