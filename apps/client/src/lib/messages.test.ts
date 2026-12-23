import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const dir = join(__dirname, "../../messages");
const keys = (o: object, p = ""): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
const load = (f: string) => JSON.parse(readFileSync(join(dir, f), "utf8"));

it("has every cart, checkout, account and product text in every language", () => {
  const pick = (d: Record<string, object>) => ["cart", "checkout", "checkoutErrors", "cabinet", "product", "productStandard"].flatMap((k) => keys(d[k], `${k}.`)).sort();
  const en = pick(load("en.json"));
  for (const f of readdirSync(dir).filter((name) => name.endsWith(".json"))) expect(pick(load(f)), f).toEqual(en);
});
