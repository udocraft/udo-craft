#!/usr/bin/env node
// Stop: type-checks only the workspaces edited since the last Stop.
// On failure, exit 2 sends the errors back so Claude fixes them before ending.
// It blocks once per turn at most (stop_hook_active), so it cannot loop.
import { readFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
let input = {};
try { input = JSON.parse(readFileSync(0, "utf8")); } catch {}

const marker = join(root, ".claude", ".cache", "touched-workspaces");
if (!existsSync(marker)) process.exit(0);

const workspaces = [...new Set(readFileSync(marker, "utf8").split("\n").filter(Boolean))];
rmSync(marker, { force: true });
if (input.stop_hook_active) process.exit(0);

const failures = [];
for (const ws of workspaces) {
  const dir = join(root, ws);
  if (!existsSync(join(dir, "tsconfig.json"))) continue;
  const r = spawnSync("npx", ["tsc", "--noEmit", "-p", "tsconfig.json"], { cwd: dir, encoding: "utf8", timeout: 170_000 });
  if (r.status !== 0) {
    const out = `${r.stdout || ""}${r.stderr || ""}`.split("\n").filter((l) => l.includes("error TS")).slice(0, 15).join("\n");
    failures.push(`${ws}:\n${out || "(tsc failed or timed out with no TS errors printed)"}`);
  }
}

if (failures.length) {
  process.stderr.write(`Type-check failed in workspaces you edited. Fix these, or say why they predate your change:\n\n${failures.join("\n\n")}\n`);
  process.exit(2);
}
