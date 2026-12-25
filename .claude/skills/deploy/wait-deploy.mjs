#!/usr/bin/env node
// Waits for Vercel's GitHub deployments of one commit and prints their state and URL.
// Usage: node .claude/skills/deploy/wait-deploy.mjs <sha> <Preview|Production> [timeoutMinutes=15]
// Exit 0: every deployment succeeded. 1: one failed. 2: none appeared or timed out.
import { execFileSync } from "node:child_process";

const [sha, kind = "Preview", minutes = "15"] = process.argv.slice(2);
if (!sha) { console.error("usage: wait-deploy.mjs <sha> <Preview|Production> [timeoutMinutes]"); process.exit(2); }
const repo = execFileSync("gh", ["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"], { encoding: "utf8" }).trim();
const api = (path) => JSON.parse(execFileSync("gh", ["api", path], { encoding: "utf8" }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const deadline = Date.now() + Number(minutes) * 60_000;
const firstSeenBy = Date.now() + 4 * 60_000; // Vercel normally registers a deployment within a minute or two
const terminal = new Set(["success", "failure", "error", "inactive"]);
let last = "";

while (Date.now() < deadline) {
  const deps = api(`repos/${repo}/deployments?sha=${sha}&per_page=20`).filter((d) => d.environment.startsWith(kind));
  if (!deps.length && Date.now() > firstSeenBy) { console.log(`No ${kind} deployment for ${sha.slice(0, 7)} after 4 min. Check the Vercel GitHub integration.`); process.exit(2); }
  const rows = deps.map((d) => {
    const s = api(`repos/${repo}/deployments/${d.id}/statuses?per_page=1`)[0];
    return { env: d.environment, state: s?.state ?? "pending", url: s?.environment_url || s?.target_url || "" };
  });
  const line = rows.map((r) => `${r.env}: ${r.state}`).join(" | ");
  if (line !== last) { console.log(`[${new Date().toISOString().slice(11, 19)}] ${line || "waiting for deployments…"}`); last = line; }
  if (rows.length && rows.every((r) => terminal.has(r.state))) {
    for (const r of rows) console.log(`${r.state === "success" ? "OK  " : "FAIL"} ${r.env} ${r.url}`);
    process.exit(rows.every((r) => r.state === "success") ? 0 : 1);
  }
  await sleep(15_000);
}
console.log(`Timed out after ${minutes} min: ${last}`);
process.exit(2);
