// Runs the tgcloud CLI for one of the two bots. They share the code in tgcloud/, but each
// needs its own folder, because the CLI keeps the bot's token and deploy state there.
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const ENDPOINTS = { client: "/api/telegram/webhook", team: "/api/telegram/team/webhook" };

const [bot, ...args] = process.argv.slice(2);
if (!(bot in ENDPOINTS) || !args.length) {
  console.error("Usage: node run.mjs <client|team> <login|configure|push|status|webhook|tasks|…>");
  process.exit(1);
}

const dir = path.join(ROOT, "bots", bot);
mkdirSync(path.join(dir, ".tgcloud"), { recursive: true });
rmSync(path.join(dir, "tgcloud"), { recursive: true, force: true });
cpSync(path.join(ROOT, "tgcloud"), path.join(dir, "tgcloud"), { recursive: true });
writeFileSync(path.join(dir, "tgcloud.jsonc"), "{}\n");

let command = args;
if (args[0] === "configure") {
  const { INBOX_URL, INBOX_SECRET } = process.env;
  if (!INBOX_URL || !INBOX_SECRET) {
    console.error("Set INBOX_URL (admin address) and INBOX_SECRET (this bot's webhook secret) first.");
    process.exit(1);
  }
  const url = INBOX_URL.replace(/\/$/, "") + ENDPOINTS[bot];
  command = ["run", "tasks/configure", JSON.stringify({ url, secret: INBOX_SECRET })];
}
const cli = path.join(ROOT, "node_modules", "@tgcloud", "cli", "bin", "tgcloud.js");
process.exit(spawnSync(process.execPath, [cli, ...command], { cwd: dir, stdio: "inherit" }).status ?? 1);
