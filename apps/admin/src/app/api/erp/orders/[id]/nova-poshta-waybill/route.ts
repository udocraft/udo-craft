import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ProviderError } from "@udo/shared/integrations";
import type { NpOption } from "@udo/shared/integrations/nova-poshta";
import { live } from "@/lib/integrations/live";
import { createWaybill, deleteWaybill, waybillLabel, type NovaPoshtaSender, type Waybill } from "@/lib/integrations/nova-poshta";
import { requireErpUser } from "../../../_lib";

export const maxDuration = 60;

const Place = z.object({ ref: z.string().uuid(), label: z.string().max(300) });
const name = z.string().trim().min(2).max(60);
const Input = z.object({
  recipient: z.object({ lastName: name, firstName: name, middleName: z.string().trim().max(60).optional(), phone: z.string().regex(/^380\d{9}$/) }),
  city: Place,
  warehouse: Place,
  weightKg: z.number().min(0.1).max(1000),
  seats: z.number().int().min(1).max(100),
  costUah: z.number().int().min(1).max(1_000_000),
  description: z.string().trim().min(3).max(100),
  payer: z.enum(["Sender", "Recipient"]),
});

type Params = { params: { id: string } };
type Service = NonNullable<Awaited<ReturnType<typeof requireErpUser>>["service"]>;

function fail(err: unknown) {
  if (err instanceof ProviderError) return NextResponse.json({ error: err.message }, { status: 502 });
  console.error("[waybill]", err instanceof Error ? err.message : "unknown error");
  return NextResponse.json({ error: "Помилка сервера. Спробуйте ще раз" }, { status: 500 });
}

async function load(service: Service, leadId: string) {
  const { data, error } = await service.from("leads").select("nova_poshta_data").eq("id", leadId).maybeSingle();
  if (error) throw new Error(error.message);
  const stored = (data?.nova_poshta_data ?? {}) as { waybill?: Partial<Waybill> };
  // Older drafts have no number: they were never sent to Nova Poshta.
  return { found: !!data, stored, waybill: stored.waybill?.ref ? (stored.waybill as Waybill) : null };
}

async function store(service: Service, leadId: string, data: object) {
  const { error } = await service.from("leads").update({ nova_poshta_data: data }).eq("id", leadId);
  if (error) throw new Error(error.message);
}

// POST /api/erp/orders/:id/nova-poshta-waybill — create a real waybill.
export async function POST(request: NextRequest, { params }: Params) {
  const { service, error } = await requireErpUser("erp.manage");
  if (error) return error;
  const parsed = Input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Перевірте введені дані" }, { status: 400 });
  try {
    const integration = await live("nova_poshta");
    if (!integration) return NextResponse.json({ error: "Увімкніть Нову пошту: Налаштування → Інтеграції" }, { status: 400 });
    const { sender, sender_city, sender_warehouse } = integration.config as { sender?: NovaPoshtaSender; sender_city?: NpOption; sender_warehouse?: NpOption };
    if (!sender || !sender_city || !sender_warehouse) {
      return NextResponse.json({ error: "Оберіть відділення відправлення: Налаштування → Інтеграції → Нова пошта" }, { status: 400 });
    }
    const { found, stored, waybill: existing } = await load(service!, params.id);
    if (!found) return NextResponse.json({ error: "Замовлення не знайдено" }, { status: 404 });
    if (existing) return NextResponse.json({ error: `ТТН уже створено: ${existing.number}` }, { status: 409 });

    const waybill = await createWaybill(integration.secrets.api_key, sender, { city: sender_city, warehouse: sender_warehouse }, parsed.data);
    try {
      await store(service!, params.id, { ...stored, waybill });
    } catch (err) {
      // Do not leave a waybill nobody can see.
      await deleteWaybill(integration.secrets.api_key, waybill.ref).catch(() => {});
      throw err;
    }
    return NextResponse.json(waybill, { status: 201 });
  } catch (err) {
    return fail(err);
  }
}

// GET /api/erp/orders/:id/nova-poshta-waybill — the 100×100 label as PDF.
export async function GET(_request: NextRequest, { params }: Params) {
  const { service, error } = await requireErpUser();
  if (error) return error;
  try {
    const [{ waybill }, integration] = await Promise.all([load(service!, params.id), live("nova_poshta")]);
    if (!waybill || !integration) return NextResponse.json({ error: "ТТН не знайдено" }, { status: 404 });
    return new NextResponse(await waybillLabel(integration.secrets.api_key, waybill.ref), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${waybill.number}.pdf"`, "Cache-Control": "private, no-store" },
    });
  } catch (err) {
    return fail(err);
  }
}

// DELETE /api/erp/orders/:id/nova-poshta-waybill — possible until the parcel is handed over.
export async function DELETE(_request: NextRequest, { params }: Params) {
  const { service, error } = await requireErpUser("erp.manage");
  if (error) return error;
  try {
    const [{ stored, waybill }, integration] = await Promise.all([load(service!, params.id), live("nova_poshta")]);
    if (!waybill || !integration) return NextResponse.json({ error: "ТТН не знайдено" }, { status: 404 });
    await deleteWaybill(integration.secrets.api_key, waybill.ref);
    await store(service!, params.id, { ...stored, waybill: null });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
