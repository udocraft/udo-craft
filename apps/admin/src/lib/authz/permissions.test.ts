import { describe, expect, test } from "vitest";
import { NextRequest } from "next/server";
import { ROLE_PERMISSIONS } from "@udo/authz";
import { permissionForAdminApi } from "./permissions";

const required = (method: string, path: string) =>
  permissionForAdminApi(new NextRequest(`https://admin.example.com${path}`, { method }));

describe("deleting orders", () => {
  test("both ways to delete need orders.delete", () => {
    expect(required("DELETE", "/api/leads/123")).toBe("orders.delete");
    expect(required("POST", "/api/leads/bulk-delete")).toBe("orders.delete");
  });

  test("reading, creating and editing orders keep general access", () => {
    expect(required("GET", "/api/leads")).toBe("admin.access");
    expect(required("POST", "/api/leads")).toBe("admin.access");
    expect(required("PATCH", "/api/leads/123")).toBe("admin.access");
  });

  test("only managers and administrators may do it", () => {
    const allowed = Object.keys(ROLE_PERMISSIONS).filter((role) => ROLE_PERMISSIONS[role].includes("orders.delete"));
    expect(allowed.sort()).toEqual(["admin", "manager"]);
  });
});
