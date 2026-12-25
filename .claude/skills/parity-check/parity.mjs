#!/usr/bin/env node
// Compares the client and admin customisers and prints a markdown parity table.
// Usage: node .claude/skills/parity-check/parity.mjs [--since=90.days]
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { execFileSync } from "node:child_process";

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const since = (process.argv.find((a) => a.startsWith("--since=")) || "--since=90.days").slice(8);
const CLIENT = "apps/client/src/app/[locale]/order/_components";
const ADMIN = "apps/admin/src/app/(dashboard)/orders/new/_components";

// Files that do the same job under different names: [client, admin].
const PAIRS = [
  [["PriceDetails.tsx", "ProductOptions.tsx", "QuantityStepper.tsx"], ["QtyPricePanel.tsx"]],
  [["../../../../components/LayersList.tsx"], ["../../../../../components/layers-list.tsx"]],
  [["ContactForm.tsx"], ["CheckoutForm.tsx"]],
  [["DesktopCartPanel.tsx", "MobileCartBar.tsx"], ["MobileAdminCart.tsx"]],
];

const list = (dir) => {
  const out = [];
  const walk = (d) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(tsx?|mjs)$/.test(n) && !/\.test\./.test(n)) out.push(relative(dir, p));
    }
  };
  walk(join(root, dir));
  return out.sort();
};
const lines = (p) => (existsSync(p) ? readFileSync(p, "utf8").split("\n").length : 0);
const diffCount = (a, b) => {
  try { execFileSync("diff", [a, b]); return 0; }
  catch (e) { return String(e.stdout).split("\n").filter((l) => /^[<>]/.test(l)).length; }
};
const commits = (dir) => execFileSync("git", ["log", `--since=${since}`, "--oneline", "--", dir], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean).length;

const c = list(CLIENT), a = list(ADMIN);
const paired = new Set();
for (const [cs, as] of PAIRS) { cs.forEach((f) => paired.add("c:" + f)); as.forEach((f) => paired.add("a:" + f)); }

const both = c.filter((f) => a.includes(f));
const clientOnly = c.filter((f) => !a.includes(f) && !paired.has("c:" + f));
const adminOnly = a.filter((f) => !c.includes(f) && !paired.has("a:" + f));

const out = [];
out.push(`# Customiser parity (${new Date().toISOString().slice(0, 10)})`, "");
out.push(`Client: \`${CLIENT}\` ${c.length} files, ${commits(CLIENT)} commits since ${since}.`);
out.push(`Admin: \`${ADMIN}\` ${a.length} files, ${commits(ADMIN)} commits since ${since}.`, "");
out.push("## Same file name in both", "", "| File | Client lines | Admin lines | Diff lines |", "|---|---|---|---|");
for (const f of both) {
  const cp = join(root, CLIENT, f), ap = join(root, ADMIN, f);
  out.push(`| ${f} | ${lines(cp)} | ${lines(ap)} | ${diffCount(cp, ap)} |`);
}
out.push("", "## Same job, different files", "", "| Client | Admin |", "|---|---|");
for (const [cs, as] of PAIRS) out.push(`| ${cs.map((f) => f.split("/").pop()).join(", ")} | ${as.map((f) => f.split("/").pop()).join(", ")} |`);
out.push("", `## Client only (${clientOnly.length}): candidates to port or share`, "", ...clientOnly.map((f) => `- ${f} (${lines(join(root, CLIENT, f))} lines)`));
out.push("", `## Admin only (${adminOnly.length}): keep as admin slot or drop`, "", ...adminOnly.map((f) => `- ${f} (${lines(join(root, ADMIN, f))} lines)`));
console.log(out.join("\n"));
