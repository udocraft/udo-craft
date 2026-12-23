import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { permissionsForRoles } from "@udo/authz";
import { canOpenPage } from "./pages";

const src = path.resolve(__dirname, "../..");
const linksIn = (file: string) => [...new Set([...readFileSync(path.join(src, "components", file), "utf8").matchAll(/\burl: "(\/[^"]*)"/g)].map((m) => m[1]))];
const menu = linksIn("app-sidebar.tsx");
const search = linksIn("command-menu.tsx");
const everything = [...new Set(["/orders/new", ...menu, ...search])];
const offered = (...roles: string[]) => {
  const permissions = [...permissionsForRoles(roles)];
  return [...new Set(everything.filter((url) => canOpenPage(url, permissions)).map((url) => url.split("?")[0]))].sort();
};
const all = [...new Set(everything.map((url) => url.split("?")[0]))].sort();
const without = (...hidden: string[]) => all.filter((page) => !hidden.includes(page));

describe("pages offered in the menu and search", () => {
  test("every link is found and leads to a page", () => {
    expect(menu.length).toBeGreaterThan(20);
    expect(search.length).toBeGreaterThan(10);
    for (const page of all) expect(existsSync(path.join(src, "app/(dashboard)", page, "page.tsx")), page).toBe(true);
  });

  test("an administrator is offered everything", () => expect(offered("admin")).toEqual(all));
  test("a manager is offered everything except users", () => expect(offered("manager")).toEqual(without("/users")));
  test("a viewer is not offered users or a new order", () => expect(offered("viewer")).toEqual(without("/users", "/orders/new")));

  test.each(["sewer", "seamstress"])("%s gets the short menu", (role) => {
    expect(offered(role)).toEqual(["/erp", "/erp/acts", "/erp/production", "/erp/receipts", "/erp/stock", "/erp/transfers", "/messages", "/orders"]);
  });

  test("someone with two roles gets both sets of pages", () => expect(offered("sewer", "manager")).toEqual(offered("manager")));
  test("no role, or a customer role, gets nothing", () => {
    expect(offered()).toEqual([]);
    expect(offered("user", "guest")).toEqual([]);
  });

  test("a similar address does not match, and an unlisted page is not offered", () => {
    const admin = [...permissionsForRoles(["admin"])];
    expect(canOpenPage("/orders-archive", admin)).toBe(false);
    expect(canOpenPage("/unknown", admin)).toBe(false);
  });
});
