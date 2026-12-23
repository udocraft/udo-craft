import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isIntegrationProvider, ProviderError, type IntegrationProvider } from "@udo/shared/integrations";
import { logAdminAuditEvent } from "@/lib/authz/audit";
import { requireAdminPermission } from "@/lib/authz/guard";
import { changeSettings, IntegrationError, removeKeys, saveAndCheck, switchOff, viewIntegration } from "@/lib/integrations/manage";

export const maxDuration = 60;

const Values = z.record(z.string(), z.string().max(2000));
const Action = z.object({ action: z.enum(["check", "enable", "disable"]) });
const Place = z.object({ ref: z.string().uuid(), label: z.string().min(1).max(300) });
/** Settings that staff change without entering keys again. */
const SETTINGS: Partial<Record<IntegrationProvider, z.ZodType<Record<string, unknown>>>> = {
  keycrm: z.object({ auto_sync: z.boolean(), sync_pages: z.number().int().min(1).max(10) }).partial().strict(),
  nova_poshta: z.object({ sender_city: Place, sender_warehouse: Place }).strict(),
};

type Context = { params: { provider: string } };

async function run(
  { params }: Context, action: string, work: (provider: IntegrationProvider, userId: string) => Promise<void>,
): Promise<NextResponse> {
  const authz = await requireAdminPermission("integrations.manage");
  if (!authz.ok) return authz.response;
  const { provider } = params;
  if (!isIntegrationProvider(provider)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    await work(provider, authz.user.id);
    await logAdminAuditEvent({ actorUserId: authz.user.id, action: `integration.${action}`, resourceType: "integration", resourceId: provider });
    return NextResponse.json(await viewIntegration(provider));
  } catch (err) {
    if (err instanceof IntegrationError || err instanceof ProviderError) return NextResponse.json({ error: err.message }, { status: 400 });
    if (err instanceof z.ZodError) return NextResponse.json({ error: "Перевірте введені дані" }, { status: 400 });
    console.error("[integrations]", provider, action, err instanceof Error ? err.message : "unknown error");
    return NextResponse.json({ error: "Не вдалося зберегти. Спробуйте ще раз" }, { status: 500 });
  }
}

// PUT /api/integrations/:provider — store keys and check them.
export async function PUT(request: NextRequest, context: Context) {
  const body = await request.json().catch(() => null);
  return run(context, "save", async (provider, userId) => saveAndCheck(provider, Values.parse(body), userId));
}

// POST /api/integrations/:provider — check, switch on or switch off.
export async function POST(request: NextRequest, context: Context) {
  const parsed = Action.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  const { action } = parsed.data;
  return run(context, action, async (provider, userId) => {
    if (action === "disable") return switchOff(provider, userId);
    return saveAndCheck(provider, {}, userId, action === "enable" ? true : undefined);
  });
}

// PATCH /api/integrations/:provider — settings without keys.
export async function PATCH(request: NextRequest, context: Context) {
  const body = await request.json().catch(() => null);
  return run(context, "settings", async (provider) => {
    const schema = SETTINGS[provider];
    if (!schema) throw new IntegrationError("Немає налаштувань");
    await changeSettings(provider, schema.parse(body));
  });
}

// DELETE /api/integrations/:provider — forget the keys.
export async function DELETE(_request: NextRequest, context: Context) {
  return run(context, "delete", removeKeys);
}
