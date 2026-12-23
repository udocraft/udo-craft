export const ADMIN_PERMISSIONS = [
  "admin.access",
  "users.manage",
  "system.hard_reset",
  "system.health",
  "catalog.read",
  "catalog.write",
  "erp.read",
  "erp.manage",
  "messages.read",
  "messages.manage",
  "analytics.read",
  "uploads.manage",
  "cms.read",
  "cms.manage",
  "ai.generate",
  "integrations.manage",
  "company.manage",
  "payments.manage",
  "payments.refund",
  "orders.manage",
  "orders.delete",
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<string, AdminPermission[]> = {
  admin: [...ADMIN_PERMISSIONS],
  manager: [
    "admin.access",
    "catalog.read",
    "catalog.write",
    "erp.read",
    "erp.manage",
    "messages.read",
    "messages.manage",
    "analytics.read",
    "uploads.manage",
    "cms.read",
    "cms.manage",
    "ai.generate",
    "system.health",
    "payments.manage",
    "orders.manage",
    "orders.delete",
  ],
  // Looks at everything staff work with, changes nothing. The database enforces the same (is_staff_editor).
  viewer: ["admin.access", "catalog.read", "erp.read", "messages.read", "analytics.read", "cms.read", "system.health"],
  sewer: ["admin.access", "orders.manage", "erp.read", "erp.manage", "messages.read"],
  seamstress: ["admin.access", "orders.manage", "erp.read", "erp.manage", "messages.read"],
};

export function isAdminPermission(value: string): value is AdminPermission {
  return (ADMIN_PERMISSIONS as readonly string[]).includes(value);
}

export function permissionsForRoles(roles: Iterable<string>): Set<AdminPermission> {
  const permissions = new Set<AdminPermission>();

  for (const role of roles) {
    for (const permission of ROLE_PERMISSIONS[role] ?? []) {
      permissions.add(permission);
    }
  }

  return permissions;
}

export function hasPermission(
  permissions: Set<AdminPermission> | AdminPermission[],
  required: AdminPermission,
): boolean {
  const permissionSet = permissions instanceof Set ? permissions : new Set(permissions);
  return permissionSet.has(required);
}
