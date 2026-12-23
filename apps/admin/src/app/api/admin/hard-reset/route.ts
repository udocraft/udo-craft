import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireAdminPermission } from "@/lib/authz/guard";
import { logAdminAuditEvent } from "@/lib/authz/audit";
import { RESET_GROUPS, isResetPhrase, resolveResetGroups } from "@/lib/data-reset";
import { createServiceClient } from "@/lib/supabase/service";
import { COMPANY_SLUG } from "@udo/shared/company";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const isEnabled = () => process.env.NODE_ENV !== "production" || process.env.HARD_RESET_ENABLED === "true";

/** A table this database does not have. A missing column is a real error and must not look like success. */
const isMissingTable = (error: { code?: string; message: string }) =>
  error.code === "42P01" || error.code === "PGRST205" || error.message.includes("Could not find the table");

/** PostgREST deletes only with a filter, so every row is matched by its key. */
const keyColumn = (table: string) => (table === "user_ai_quota" ? "user_id" : "id");

/** Company details live next to the site texts but are settings, so erasing the texts keeps them. */
const erasable = <T,>(query: T, table: string): T =>
  table === "cms_content" ? (query as unknown as { neq(column: string, value: string): T }).neq("slug", COMPANY_SLUG) : query;

// GET /api/admin/hard-reset — whether erasing is switched on, and how many records each group holds.
// A count of null means it could not be read.
export async function GET() {
  const authz = await requireAdminPermission("system.hard_reset");
  if (!authz.ok) return authz.response;

  const service = createServiceClient();
  const groups = await Promise.all(RESET_GROUPS.map(async (group) => {
    const counts = await Promise.all(group.tables.map(async (table) => {
      const { count, error } = await erasable(service.from(table).select("*", { count: "exact", head: true }), table);
      if (!error) return count ?? 0;
      return isMissingTable(error) ? 0 : null;
    }));
    return { key: group.key, count: counts.some((c) => c === null) ? null : counts.reduce<number>((sum, c) => sum + (c ?? 0), 0) };
  }));
  return NextResponse.json({ enabled: isEnabled(), groups });
}

export async function POST(request: NextRequest) {
  const authz = await requireAdminPermission("system.hard_reset");
  if (!authz.ok) return authz.response;

  if (!isEnabled()) return NextResponse.json({ error: "Видалення даних вимкнено на сервері" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const groups = resolveResetGroups(body?.groups);
  if (!groups) return NextResponse.json({ error: "Виберіть, що видалити" }, { status: 400 });
  if (!isResetPhrase(body?.confirmation)) return NextResponse.json({ error: "Невірна фраза підтвердження" }, { status: 400 });
  if (!authz.user.email || typeof body?.password !== "string" || body.password.length === 0) {
    return NextResponse.json({ error: "Введіть свій пароль" }, { status: 400 });
  }

  const { url, anonKey } = getSupabasePublicEnv();
  const verifier = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
  });
  const { error: passwordError } = await verifier.auth.signInWithPassword({ email: authz.user.email, password: body.password });
  if (passwordError) return NextResponse.json({ error: "Невірний пароль" }, { status: 401 });

  const audit = (action: string, metadata: Record<string, unknown>) => logAdminAuditEvent({
    actorUserId: authz.user.id, action, resourceType: "database", metadata: { groups: groups.map((g) => g.key), ...metadata },
  });
  // Written before anything is deleted, so an interrupted run leaves a trace too.
  await audit("system.hard_reset.started", {});

  const service = createServiceClient();
  const results: Array<{ table: string; deleted: number | null; skipped?: boolean }> = [];
  const total = () => results.reduce((sum, row) => sum + (row.deleted ?? 0), 0);

  for (const group of groups) {
    for (const table of group.tables) {
      const { count, error } = await erasable(service.from(table).delete({ count: "exact" }).not(keyColumn(table), "is", null), table);
      if (!error) {
        results.push({ table, deleted: count ?? null });
      } else if (isMissingTable(error)) {
        results.push({ table, deleted: 0, skipped: true });
      } else {
        console.error("[hard-reset] stopped", { table, message: error.message });
        await audit("system.hard_reset.failed", { table, error: error.message, results });
        return NextResponse.json({
          error: `Видалення зупинилося на розділі «${group.label}». Уже видалено записів: ${total()}. Решта даних на місці.`,
          deleted: total(),
        }, { status: 500 });
      }
    }
  }

  await audit("system.hard_reset", { results });
  return NextResponse.json({ ok: true, deleted: total() });
}
