"use client";

import * as React from "react";
import type { AdminPermission } from "@udo/authz";

const PermissionsContext = React.createContext<readonly AdminPermission[]>([]);

/** Gives the signed-in person's permissions to the page, so it can hide what they cannot do. The API checks them again. */
export function PermissionsProvider({ permissions, children }: { permissions: readonly AdminPermission[]; children: React.ReactNode }) {
  return <PermissionsContext.Provider value={permissions}>{children}</PermissionsContext.Provider>;
}

export const usePermissions = () => React.useContext(PermissionsContext);

export const usePermission = (permission: AdminPermission) => usePermissions().includes(permission);
