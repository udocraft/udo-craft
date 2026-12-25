#!/usr/bin/env node
// PostToolUse (Edit|Write|MultiEdit):
//  1. remembers which workspace was edited, so the Stop hook type-checks only that one;
//  2. reminds Claude about admin parity when a customiser file changes.
import { readFileSync, mkdirSync, appendFileSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
let input = {};
try { input = JSON.parse(readFileSync(0, "utf8")); } catch { process.exit(0); }

const abs = input?.tool_input?.file_path;
if (!abs) process.exit(0);
const file = relative(root, abs);
if (file.startsWith("..")) process.exit(0);

const ws = file.match(/^(apps|packages)\/([^/]+)\//);
if (ws && /\.(ts|tsx)$/.test(file)) {
  const dir = join(root, ".claude", ".cache");
  mkdirSync(dir, { recursive: true });
  appendFileSync(join(dir, "touched-workspaces"), `${ws[1]}/${ws[2]}\n`);
}

const CLIENT = "apps/client/src/app/[locale]/order/_components/";
const ADMIN = "apps/admin/src/app/(dashboard)/orders/new/_components/";
const SHARED = "packages/shared/src/useCustomizer.ts";

let note = "";
if (file.startsWith(CLIENT)) {
  note = `Parity: you edited the client customiser (${file.slice(CLIENT.length)}). Admin has a forked copy in ${ADMIN}. In your report, say for admin: same change applied, admin-only slot, or not applicable with a reason. /parity-check compares them.`;
} else if (file.startsWith(ADMIN)) {
  note = `Parity: you edited the admin customiser (${file.slice(ADMIN.length)}). The client in ${CLIENT} is the source of truth for UX; match its behaviour unless this is an admin-only part.`;
} else if (file === SHARED) {
  note = "Parity: useCustomizer is shared by admin and client. Check both callers still type-check.";
}

if (note) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: note } }));
}
