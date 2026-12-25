#!/usr/bin/env node
// Runs type-check, lint and unit tests only for workspaces changed against a base branch
// (committed on this branch plus uncommitted). Usage: node .claude/skills/ship-check/ship-check.mjs [base, default origin/main]
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const hasRef = (r) => spawnSync("git", ["rev-parse", "--verify", "--quiet", r], { cwd: root }).status === 0;
// Local main is often stale: prefer origin/main.
const base = process.argv[2] || (hasRef("origin/main") ? "origin/main" : "main");
const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);

let mergeBase = base;
try { mergeBase = git("merge-base", base, "HEAD")[0]; } catch {}
const files = new Set([...git("diff", "--name-only", mergeBase), ...git("ls-files", "--others", "--exclude-standard")]);

const ws = new Set();
for (const f of files) { const m = f.match(/^(apps|packages)\/([^/]+)\//); if (m) ws.add(`${m[1]}/${m[2]}`); }
// Shared packages feed both apps.
if ([...ws].some((w) => w.startsWith("packages/"))) { ws.add("apps/client"); ws.add("apps/admin"); }

if (!ws.size) { console.log(`No workspace changes against ${base}. Nothing to check.`); process.exit(0); }

const rows = [];
let failed = false;
for (const w of [...ws].sort()) {
  const pkgPath = join(root, w, "package.json");
  if (!existsSync(pkgPath)) continue;
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  for (const script of ["type-check", "lint", "test"]) {
    if (!pkg.scripts?.[script] || /echo /.test(pkg.scripts[script])) continue;
    const t = Date.now();
    const r = spawnSync("npm", ["run", script, "--silent"], { cwd: join(root, w), encoding: "utf8", timeout: 600_000 });
    const outAll = `${r.stdout || ""}${r.stderr || ""}`;
    if (script === "test" && /No test files found/.test(outAll)) { rows.push(`| ${w} | test | skip (no tests) | - | |`); continue; }
    const ok = r.status === 0;
    if (!ok) failed = true;
    const tail = ok ? "" : `${r.stdout || ""}${r.stderr || ""}`.trim().split("\n").filter((l) => /error|fail|✗|×/i.test(l)).slice(0, 8).join(" / ");
    rows.push(`| ${w} | ${script} | ${ok ? "pass" : "FAIL"} | ${((Date.now() - t) / 1000).toFixed(0)}s | ${tail.replace(/\|/g, "\\|").slice(0, 300)} |`);
  }
}
console.log(`Changed against ${base}: ${files.size} files in ${[...ws].join(", ")}\n`);
console.log("| Workspace | Check | Result | Time | First errors |\n|---|---|---|---|---|\n" + rows.join("\n"));

// UI contract on added .tsx lines.
if ([...files].some((f) => f.endsWith(".tsx"))) {
  const ui = spawnSync("node", [join(root, ".claude/skills/ui-check/ui-check.mjs"), "--base", base], { cwd: root, encoding: "utf8" });
  console.log("\n" + (ui.stdout || ui.stderr).trim());
  if (ui.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
