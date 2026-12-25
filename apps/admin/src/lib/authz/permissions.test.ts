import { describe, expect, test } from "vitest";
import { NextRequest } from "next/server";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { ROLE_PERMISSIONS } from "@udo/authz";
import { permissionForAdminApi } from "./permissions";

const required = (method: string, path: string) =>
  permissionForAdminApi(new NextRequest(`https://admin.example.com${path}`, { method }));

describe("deleting orders", () => {
  test("both ways to delete need orders.delete", () => {
    expect(required("DELETE", "/api/leads/123")).toBe("orders.delete");
    expect(required("POST", "/api/leads/bulk-delete")).toBe("orders.delete");
  });

  test("reading orders keeps general access; creating and editing need orders.manage", () => {
    expect(required("GET", "/api/leads")).toBe("admin.access");
    expect(required("POST", "/api/leads")).toBe("orders.manage");
    expect(required("PATCH", "/api/leads/123")).toBe("orders.manage");
    for (const role of ["admin", "manager", "sewer", "seamstress"]) expect(ROLE_PERMISSIONS[role]).toContain("orders.manage");
  });

  test("only managers and administrators may do it", () => {
    const allowed = Object.keys(ROLE_PERMISSIONS).filter((role) => ROLE_PERMISSIONS[role].includes("orders.delete"));
    expect(allowed.sort()).toEqual(["admin", "manager"]);
  });
});

describe("company details", () => {
  test("every staff role reads them, only administrators change them", () => {
    expect(required("GET", "/api/company")).toBe("admin.access");
    expect(required("PUT", "/api/company")).toBe("company.manage");
    expect(Object.keys(ROLE_PERMISSIONS).filter((r) => ROLE_PERMISSIONS[r].includes("company.manage"))).toEqual(["admin"]);
  });
});

describe("viewer", () => {
  const API = path.resolve(__dirname, "../../app/api");
  const files = readdirSync(API, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith("route.ts"));
  // Checked by their own secret or signature, or used before signing in.
  const OUTSIDE = /^(auth|email\/inbound|inbox\/dispatch|instagram\/webhook|telegram\/webhook|telegram\/team\/webhook)/;
  const changes = files.filter((f) => !OUTSIDE.test(f)).flatMap((file) => {
    const source = readFileSync(path.join(API, file), "utf8");
    const own = [...source.matchAll(/requireAdminPermission\("([a-z._]+)"/g)].map((m) => m[1]);
    const url = `/api/${path.dirname(file)}`.replace(/\[(\w+)\]/g, "123");
    return [...source.matchAll(/export (?:async function|const) (POST|PUT|PATCH|DELETE)\b/g)].map(([, method]) => ({ method, url, own }));
  });

  test("finds the routes that change data", () => {
    expect(changes.length).toBeGreaterThan(50);
  });

  test.each(changes)("$method $url is refused", ({ method, url, own }) => {
    const viewer: readonly string[] = ROLE_PERMISSIONS.viewer;
    const gate = required(method, url);
    expect(gate).not.toBeNull();
    // Refused by the middleware, or by every check inside the route.
    expect(!viewer.includes(gate!) || (own.length > 0 && own.every((p) => !viewer.includes(p)))).toBe(true);
  });

  test.each(["/api/leads", "/api/products", "/api/erp/materials", "/api/messages", "/api/analytics/range", "/api/cms"])("can read %s", (url) => {
    expect(ROLE_PERMISSIONS.viewer).toContain(required("GET", url));
  });
});
