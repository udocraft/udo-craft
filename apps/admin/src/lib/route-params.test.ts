import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const apps = ["admin", "client"].map((app) => resolve(__dirname, "../../../", app, "src/app"));

describe("pages of one record", () => {
  // Next 14 passes params as a plain object, and React's use() crashes the page on it.
  // The type check cannot see this. Client pages read them with useParams().
  it("never unwrap params with use()", () => {
    const pages = apps.flatMap((dir) => readdirSync(dir, { recursive: true }).map((f) => join(dir, String(f)))).filter((f) => f.endsWith("page.tsx"));
    expect(pages.length).toBeGreaterThan(40);
    expect(pages.filter((f) => /\buse\((params|searchParams)\)/.test(readFileSync(f, "utf8")))).toEqual([]);
  });
});
