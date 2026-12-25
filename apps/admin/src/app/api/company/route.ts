import { NextRequest, NextResponse } from "next/server";
import { COMPANY_SLUG, companyFromSaved } from "@udo/shared/company";
import { CompanySchema } from "@udo/shared/company-schema";
import { logAdminAuditEvent } from "@/lib/authz/audit";
import { requireAdminPermission } from "@/lib/authz/guard";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// GET /api/company — every staff role: order forms and invoices need the details.
export async function GET() {
  const authz = await requireAdminPermission("admin.access");
  if (!authz.ok) return authz.response;
  const { data, error } = await createServiceClient().from("cms_content").select("body").eq("slug", COMPANY_SLUG).maybeSingle();
  if (error) {
    console.error("[company] read failed:", error.message);
    return NextResponse.json({ error: "Не вдалося завантажити дані компанії" }, { status: 500 });
  }
  return NextResponse.json(companyFromSaved(data?.body));
}

// PUT /api/company — administrators only, because a changed IBAN redirects payments.
export async function PUT(request: NextRequest) {
  const authz = await requireAdminPermission("company.manage");
  if (!authz.ok) return authz.response;

  const parsed = CompanySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Перевірте введені дані" }, { status: 400 });
  }

  const { mapImage } = parsed.data;
  if (mapImage && new URL(mapImage).origin !== new URL(getSupabasePublicEnv().url).origin) {
    return NextResponse.json({ error: "Невідома адреса зображення карти" }, { status: 400 });
  }

  const service = createServiceClient();
  const { data: before } = await service.from("cms_content").select("body").eq("slug", COMPANY_SLUG).maybeSingle();
  const { error } = await service.from("cms_content").upsert({
    slug: COMPANY_SLUG,
    title: "Компанія",
    body: parsed.data,
    updated_at: new Date().toISOString(),
    updated_by: authz.user.id,
  }, { onConflict: "slug" });
  if (error) {
    console.error("[company] save failed:", error.message);
    return NextResponse.json({ error: "Не вдалося зберегти. Спробуйте ще раз" }, { status: 500 });
  }

  const ibans = (body: unknown) => companyFromSaved(body).entities.map((e) => e.iban).join();
  await logAdminAuditEvent({
    actorUserId: authz.user.id, action: "company.update", resourceType: "cms_content", resourceId: COMPANY_SLUG,
    metadata: { iban_changed: ibans(before?.body) !== ibans(parsed.data) },
  });
  return NextResponse.json(parsed.data);
}
