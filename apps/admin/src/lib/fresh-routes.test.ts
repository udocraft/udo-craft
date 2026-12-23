import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const API = "src/app/api";
const routes = (readdirSync(API, { recursive: true }) as string[]).filter((f) => f.endsWith("route.ts")).map((f) => join(API, f));

// Scheduled jobs have no session and only GET. Next.js 14 keeps what such a route fetches for a year.
const jobs = routes.filter((f) => readFileSync(f, "utf8").includes("process.env.CRON_SECRET"));

describe("scheduled jobs", () => {
  it("are found", () => expect(jobs.length).toBeGreaterThanOrEqual(2));
  it.each(jobs)("%s always works with fresh data", (file) => {
    expect(readFileSync(file, "utf8")).toContain('export const fetchCache = "force-no-store"');
  });
});
