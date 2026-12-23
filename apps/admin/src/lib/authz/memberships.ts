import { createServiceClient } from "@/lib/supabase/service";

/** The id of a role in the database; throws when it is not there. */
export async function findRoleId(name: string): Promise<string> {
  const { data, error } = await createServiceClient().from("roles").select("id").eq("name", name).maybeSingle();
  if (error || !data) throw new Error(error?.message ?? `Unknown role: ${name}`);
  return data.id;
}

export async function setUserRole(input: {
  userId: string;
  email?: string | null;
  fullName?: string | null;
  role: string;
}) {
  const service = createServiceClient();
  const normalizedRole = input.role === "seamstress" ? "sewer" : input.role;
  const roleId = await findRoleId(normalizedRole);

  const { error: appUserError } = await service.from("app_users").upsert({
    id: input.userId,
    email: input.email ?? null,
    full_name: input.fullName ?? null,
    updated_at: new Date().toISOString(),
  });

  if (appUserError) throw new Error(appUserError.message);

  const { error: disableError } = await service
    .from("memberships")
    .update({ status: "disabled", updated_at: new Date().toISOString() })
    .eq("user_id", input.userId);

  if (disableError) throw new Error(disableError.message);

  const { error: membershipError } = await service.from("memberships").upsert({
    user_id: input.userId,
    role_id: roleId,
    status: "active",
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,role_id" });

  if (membershipError) throw new Error(membershipError.message);

  return normalizedRole;
}

export async function listUserRoles(userIds: string[]) {
  if (userIds.length === 0) return new Map<string, string>();

  const service = createServiceClient();
  const { data, error } = await service
    .from("memberships")
    .select("user_id, roles(name)")
    .eq("status", "active")
    .in("user_id", userIds);

  if (error) throw new Error(error.message);

  const rolesByUser = new Map<string, string>();
  for (const membership of (data ?? []) as Array<{ user_id: string; roles?: { name?: string } | null }>) {
    if (membership.roles?.name && !rolesByUser.has(membership.user_id)) {
      rolesByUser.set(membership.user_id, membership.roles.name);
    }
  }

  return rolesByUser;
}
