"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { fetchCompany, SOCIAL_NETWORKS, type CompanyProfile, type LegalEntity, type SocialNetwork } from "@udo/shared/company";
import { CompanySchema } from "@udo/shared/company-schema";
import { usePermission } from "@/components/permissions";
import { SettingsCard } from "@/components/settings-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { renderMapImage } from "./map-image";
import { FormSkeleton } from "./skeletons";

const MapPicker = dynamic(() => import("./MapPicker"), {
  ssr: false,
  loading: () => <div className="h-72 w-full animate-pulse rounded-xl bg-muted" />,
});

const DAYS = ["Понеділок", "Вівторок", "Середа", "Четвер", "Пʼятниця", "Субота", "Неділя"];
const NEW_ENTITY: LegalEntity = { name: "", code: "", address: "", iban: "", bank: "", signatory: "", showOnSite: true, forInvoices: false };
const selectClass = "h-11 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

type Errors = Record<string, string>;

const FIELD_NAMES: Record<string, string> = {
  phones: "телефон", emails: "email", socials: "соцмережі", entities: "юридичні особи", address: "адреса", hours: "графік роботи", location: "координати", mapImage: "карта",
  "entities.name": "назва юридичної особи", "entities.code": "ЄДРПОУ або РНОКПП", "entities.iban": "IBAN", "entities.bank": "банк", "entities.signatory": "підписант", "entities.address": "юридична адреса",
};

/** The save button is far below most fields, so the message says which ones to correct. */
function wrongFields(errors: Errors): string {
  const names = Object.keys(errors).map((path) => {
    const [section, , key] = path.split(".");
    return FIELD_NAMES[`${section}.${key}`] ?? FIELD_NAMES[section] ?? section;
  });
  return [...new Set(names)].join(", ");
}

const replaced = <T,>(list: T[], index: number, next: T) => list.map((item, i) => (i === index ? next : item));
const without = <T,>(list: T[], index: number) => list.filter((_, i) => i !== index);

function Field({ id, label, error, hint, className, ...input }: React.ComponentProps<typeof Input> & { id: string; label: string; error?: string; hint?: string }) {
  return (
    <div className={`space-y-2 ${className ?? ""}`}>
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <Input id={id} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-note` : undefined} {...input} />
      {(error || hint) && <p id={`${id}-note`} className={`text-xs ${error ? "text-destructive" : "text-muted-foreground"}`}>{error ?? hint}</p>}
    </div>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" size="icon" aria-label={label} onClick={onClick}>
      <Trash2 className="size-4" />
    </Button>
  );
}

function AddButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return <Button type="button" variant="outline" size="sm" onClick={onClick}><Plus className="size-4" />{children}</Button>;
}

/** One line of text per row: phones and emails. The first one is the main one. */
function TextList({ name, label, add, values, errors, type, placeholder, onChange }: {
  name: "phones" | "emails"; label: string; add: string; values: string[]; errors: Errors; type: string; placeholder: string; onChange: (next: string[]) => void;
}) {
  return (
    <div className="space-y-3">
      {values.map((value, i) => {
        const error = errors[`${name}.${i}`];
        return (
          <div key={i}>
            <div className="flex items-center gap-2">
              <Input type={type} aria-label={`${label} ${i + 1}`} value={value} placeholder={placeholder} aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${name}-${i}-error` : undefined} onChange={(e) => onChange(replaced(values, i, e.target.value))} />
              <RemoveButton label={`Видалити: ${label} ${i + 1}`} onClick={() => onChange(without(values, i))} />
            </div>
            {error && <p id={`${name}-${i}-error`} className="mt-1 text-xs text-destructive">{error}</p>}
          </div>
        );
      })}
      <AddButton onClick={() => onChange([...values, ""])}>{add}</AddButton>
    </div>
  );
}

export default function CompanyTab() {
  const canEdit = usePermission("company.manage");
  const [saved, setSaved] = useState<CompanyProfile | null>(null);
  const [form, setForm] = useState<CompanyProfile | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const formRef = useRef<HTMLFormElement>(null);

  // The save button is at the end of a long form, so go to the first field to correct.
  useEffect(() => {
    if (Object.keys(errors).length) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const company = await fetchCompany();
      setSaved(company);
      setForm(company);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (failed) {
    return (
      <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-4">
        <p className="text-sm">Не вдалося завантажити дані компанії.</p>
        <Button variant="outline" size="sm" onClick={load}>Спробувати ще раз</Button>
      </div>
    );
  }
  if (!form || !saved) return <FormSkeleton rows={4} />;

  const set = (patch: Partial<CompanyProfile>) => setForm((prev) => (prev ? { ...prev, ...patch } : prev));
  const setEntity = (i: number, patch: Partial<LegalEntity>) => set({ entities: replaced(form.entities, i, { ...form.entities[i], ...patch }) });
  const moved = form.location.lat !== saved.location.lat || form.location.lng !== saved.location.lng;

  const save = async () => {
    // The picture for a new place is made below, so it is not checked yet.
    const checked = CompanySchema.safeParse(moved ? { ...form, location: saved.location } : form);
    const place = Number.isFinite(form.location.lat) && Number.isFinite(form.location.lng) && Math.abs(form.location.lat) <= 85 && Math.abs(form.location.lng) <= 180;
    if (!checked.success || !place) {
      const next: Errors = place ? {} : { location: "Перевірте координати" };
      if (!checked.success) for (const issue of checked.error.issues) next[issue.path.join(".")] ??= issue.message;
      setErrors(next);
      toast.error(`Не збережено. Перевірте: ${wrongFields(next)}`);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      let { mapImage } = form;
      if (moved) {
        const picture = await renderMapImage(form.location);
        const body = new FormData();
        body.append("files", new File([picture], `map.${picture.type === "image/webp" ? "webp" : "png"}`, { type: picture.type }));
        const upload = await fetch("/api/upload", { method: "POST", body });
        const url = upload.ok ? (await upload.json()).urls?.[0] : null;
        if (!url) throw new Error("Не вдалося зберегти зображення карти");
        mapImage = url;
      }
      const res = await fetch("/api/company", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...checked.data, location: form.location, mapImage }),
      });
      const answer = await res.json().catch(() => null);
      if (!res.ok) throw new Error(answer?.error ?? "Помилка збереження");
      setSaved(answer);
      setForm(answer);
      toast.success("Збережено. На сайті зміни зʼявляться за кілька хвилин");
    } catch (err) {
      console.error("[company] save failed", err);
      toast.error(err instanceof Error && /[а-яіїє]/i.test(err.message) ? err.message : "Не вдалося зберегти. Спробуйте ще раз");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form ref={formRef} onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
      {!canEdit && <p className="mb-4 text-sm text-muted-foreground">Дані компанії змінює лише адміністратор.</p>}
      <fieldset disabled={!canEdit || saving} className="min-w-0 space-y-4">
        <SettingsCard title="Телефони" description="Перший номер — основний: він у шапці сайту й у рахунках. Без номерів сайт не показує телефон.">
          <TextList name="phones" label="Телефон" add="Додати телефон" type="tel" placeholder="+380 XX XXX XX XX" values={form.phones} errors={errors} onChange={(phones) => set({ phones })} />
        </SettingsCard>

        <SettingsCard title="Email" description="Перша адреса — основна.">
          <TextList name="emails" label="Email" add="Додати email" type="email" placeholder="hi@u-do-craft.store" values={form.emails} errors={errors} onChange={(emails) => set({ emails })} />
        </SettingsCard>

        <SettingsCard title="Соцмережі">
          <div className="space-y-3">
            {form.socials.map((social, i) => {
              const error = errors[`socials.${i}.url`];
              return (
                <div key={i}>
                  <div className="flex items-center gap-2">
                    <select aria-label={`Соцмережа ${i + 1}`} className={selectClass} value={social.network}
                      onChange={(e) => set({ socials: replaced(form.socials, i, { ...social, network: e.target.value as SocialNetwork }) })}>
                      {Object.entries(SOCIAL_NETWORKS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                    </select>
                    <Input type="url" aria-label={`Посилання ${i + 1}`} placeholder="https://..." value={social.url} aria-invalid={error ? true : undefined}
                      aria-describedby={error ? `social-${i}-error` : undefined}
                      onChange={(e) => set({ socials: replaced(form.socials, i, { ...social, url: e.target.value }) })} />
                    <RemoveButton label={`Видалити соцмережу ${i + 1}`} onClick={() => set({ socials: without(form.socials, i) })} />
                  </div>
                  {error && <p id={`social-${i}-error`} className="mt-1 text-xs text-destructive">{error}</p>}
                </div>
              );
            })}
            <AddButton onClick={() => set({ socials: [...form.socials, { network: "facebook", url: "" }] })}>Додати соцмережу</AddButton>
          </div>
        </SettingsCard>

        <SettingsCard title="Юридичні особи" description="ФОП або ТОВ. Реквізити для рахунків бачить кожен, хто завантажує рахунок. Зміни стосуються і рахунків за старі замовлення, завантажених після збереження.">
          {errors.entities && <p className="text-xs text-destructive">{errors.entities}</p>}
          <div className="space-y-4">
            {form.entities.map((entity, i) => {
              const field = (key: "name" | "code" | "address" | "iban" | "bank" | "signatory") => ({
                id: `entity-${i}-${key}`, value: entity[key], error: errors[`entities.${i}.${key}`],
                onChange: (e: React.ChangeEvent<HTMLInputElement>) => setEntity(i, { [key]: e.target.value }),
              });
              return (
                <div key={i} role="group" aria-label={entity.name || `Юридична особа ${i + 1}`} className="space-y-4 rounded-lg border border-border p-4">
                  <div className="flex items-end gap-2">
                    <Field {...field("name")} label="Назва" placeholder="ФОП Прізвище Імʼя По батькові" className="flex-1" />
                    {form.entities.length > 1 && <RemoveButton label={`Видалити юридичну особу ${i + 1}`} onClick={() => set({ entities: without(form.entities, i) })} />}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field {...field("code")} label="ЄДРПОУ або РНОКПП" inputMode="numeric" placeholder="8 або 10 цифр" />
                    <Field {...field("signatory")} label="Підписант у рахунку" placeholder="Прізвище І. П." />
                    <Field {...field("iban")} label="IBAN" placeholder="UA…" autoComplete="off" />
                    <Field {...field("bank")} label="Банк" />
                  </div>
                  <Field {...field("address")} label="Юридична адреса" />
                  <div className="flex flex-wrap gap-x-6 gap-y-3">
                    <label className="flex items-center gap-2 text-sm">
                      <input type="radio" name="invoice-entity" className="size-4 accent-primary" checked={entity.forInvoices}
                        onChange={() => set({ entities: form.entities.map((e, j) => ({ ...e, forInvoices: j === i })) })} />
                      Виставляє рахунки
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <Switch checked={entity.showOnSite} disabled={!canEdit || saving} onCheckedChange={(showOnSite) => setEntity(i, { showOnSite })} />
                      Показувати на сайті
                    </label>
                  </div>
                </div>
              );
            })}
            <AddButton onClick={() => set({ entities: [...form.entities, NEW_ENTITY] })}>Додати юридичну особу</AddButton>
          </div>
        </SettingsCard>

        <SettingsCard title="Адреса й карта" description="Перетягніть мітку або натисніть на карту. Відвідувачі побачать зображення карти в меню та футері.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="address-uk" label="Адреса українською" value={form.address.uk} error={errors["address.uk"]} onChange={(e) => set({ address: { ...form.address, uk: e.target.value } })} />
            <Field id="address-latin" label="Адреса латиницею" hint={errors["address.latin"] ? undefined : "Для решти мов сайту"} value={form.address.latin} error={errors["address.latin"]}
              onChange={(e) => set({ address: { ...form.address, latin: e.target.value } })} />
          </div>
          <MapPicker value={form.location} disabled={!canEdit || saving} onChange={(location) => set({ location })} />
          <div className="grid gap-4 sm:grid-cols-3">
            {(["lat", "lng"] as const).map((key) => (
              <Field key={key} id={`location-${key}`} label={key === "lat" ? "Широта" : "Довгота"} type="number" step="any" error={errors.location}
                value={Number.isFinite(form.location[key]) ? form.location[key] : ""} onChange={(e) => set({ location: { ...form.location, [key]: e.target.valueAsNumber } })} />
            ))}
            <Field id="address-office" label="Офіс для самовивозу" value={form.address.office} error={errors["address.office"]} onChange={(e) => set({ address: { ...form.address, office: e.target.value } })} />
          </div>
        </SettingsCard>

        <SettingsCard title="Графік роботи">
          <div className="space-y-3">
            {form.hours.map((row, i) => {
              const error = errors[`hours.${i}.to`] ?? errors[`hours.${i}.open`] ?? errors[`hours.${i}.close`];
              const setRow = (patch: Partial<typeof row>) => set({ hours: replaced(form.hours, i, { ...row, ...patch }) });
              return (
                <div key={i}>
                  <div className="flex flex-wrap items-center gap-2">
                    {(["from", "to"] as const).map((key) => (
                      <select key={key} aria-label={`${key === "from" ? "З дня" : "До дня"}, рядок ${i + 1}`} className={selectClass} value={row[key]} onChange={(e) => setRow({ [key]: Number(e.target.value) })}>
                        {DAYS.map((name, d) => <option key={name} value={d + 1}>{name}</option>)}
                      </select>
                    ))}
                    {(["open", "close"] as const).map((key) => (
                      <Input key={key} type="time" aria-label={`${key === "open" ? "Відкриття" : "Закриття"}, рядок ${i + 1}`} className="w-28" value={row[key]} onChange={(e) => setRow({ [key]: e.target.value })} />
                    ))}
                    <RemoveButton label={`Видалити рядок ${i + 1}`} onClick={() => set({ hours: without(form.hours, i) })} />
                  </div>
                  {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
                </div>
              );
            })}
            <AddButton onClick={() => set({ hours: [...form.hours, { from: 6, to: 6, open: "10:00", close: "16:00" }] })}>Додати дні</AddButton>
          </div>
        </SettingsCard>

        {canEdit && (
          <Button type="submit">
            {saving && <Loader2 className="size-4 animate-spin" />}
            Зберегти зміни
          </Button>
        )}
      </fieldset>
    </form>
  );
}
