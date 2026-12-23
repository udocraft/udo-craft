import type { AdminPermission } from "@udo/authz";

/**
 * What a person needs before the menu and the search offer them a page. First match wins.
 * It follows permissionForAdminApi(), so nobody is sent to a page whose data they cannot load.
 * Clients and settings load for any staff member; they stay out of the short menu for sewing staff.
 */
const PAGE_PERMISSIONS: ReadonlyArray<[path: string, needs: AdminPermission[]]> = [
  ["/orders/new", ["orders.manage", "catalog.read"]],
  ["/orders", ["admin.access"]],
  ["/clients", ["analytics.read"]],
  ["/messages", ["messages.read"]],
  ["/analytics", ["analytics.read"]],
  ["/visitors", ["analytics.read"]],
  ["/catalog", ["catalog.read"]],
  ["/prints", ["catalog.read"]],
  ["/erp", ["erp.read"]],
  ["/cms", ["cms.read"]],
  ["/users", ["users.manage"]],
  ["/settings", ["system.health"]],
];

/** Whether to offer this page. A page missing from the list is not offered to anyone. */
export function canOpenPage(url: string, permissions: readonly AdminPermission[]): boolean {
  const path = url.split("?")[0];
  const rule = PAGE_PERMISSIONS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`));
  return !!rule && rule[1].every((permission) => permissions.includes(permission));
}
