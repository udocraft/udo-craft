#!/usr/bin/env node
// Static UI-contract check for .tsx files. Approximate by design: it reads JSX tags, not a full AST.
// Usage:
//   node .claude/skills/ui-check/ui-check.mjs              -> lines added on this branch vs origin/main (plus untracked files)
//   node .claude/skills/ui-check/ui-check.mjs --base main  -> same, other base
//   node .claude/skills/ui-check/ui-check.mjs <file|dir>…  -> whole files
// Exit 1 when any FAIL is found.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8", maxBuffer: 64 << 20 });
const hasRef = (r) => spawnSync("git", ["rev-parse", "--verify", "--quiet", r], { cwd: root }).status === 0;

const args = process.argv.slice(2);
const baseIdx = args.indexOf("--base");
const base = baseIdx >= 0 ? args.splice(baseIdx, 2)[1] : hasRef("origin/main") ? "origin/main" : "main";
const inScope = (f) => /\.tsx$/.test(f) && /^(apps\/[^/]+\/src|packages\/(ui|shared))\//.test(f) && !/\.(test|stories)\.tsx$/.test(f);
const isPrimitive = (f) => /^packages\/ui\/components\/ui\//.test(f);

/** @type {Map<string, Set<number> | null>} file -> added line numbers (null = whole file) */
const targets = new Map();
if (args.length) {
  const walk = (p) => {
    const abs = join(process.cwd(), p);
    if (!existsSync(abs)) return;
    if (statSync(abs).isDirectory()) { for (const e of readdirSync(abs)) if (e !== "node_modules" && !e.startsWith(".")) walk(join(p, e)); return; }
    const rel = relative(root, abs);
    if (inScope(rel)) targets.set(rel, null);
  };
  args.forEach(walk);
} else {
  let mb = base;
  try { mb = git("merge-base", base, "HEAD").trim(); } catch {}
  for (const f of git("ls-files", "--others", "--exclude-standard").split("\n")) if (f && inScope(f)) targets.set(f, null);
  const diff = git("diff", "-U0", "--no-color", mb, "--", "*.tsx");
  let file = null;
  for (const line of diff.split("\n")) {
    const fm = line.match(/^\+\+\+ b\/(.+)$/);
    if (fm) { file = inScope(fm[1]) ? fm[1] : null; if (file && !targets.has(file)) targets.set(file, new Set()); continue; }
    const hm = line.match(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/);
    if (hm && file && targets.get(file)) {
      const start = +hm[1], n = hm[2] === undefined ? 1 : +hm[2];
      for (let i = 0; i < n; i++) targets.get(file).add(start + i);
    }
  }
}

// Extract JSX opening tags with their start/end lines, honouring {…} and quotes inside attributes.
function tags(src) {
  const out = [];
  const re = /<([A-Za-z][\w.]*)(?=[\s/>])/g;
  let m;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length, depth = 0, q = null;
    for (; i < src.length; i++) {
      const c = src[i];
      if (q) { if (c === q && src[i - 1] !== "\\") q = null; continue; }
      if (c === '"' || c === "'" || c === "`") { q = c; continue; }
      if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0) break;
    }
    const text = src.slice(m.index, i + 1);
    const line = src.slice(0, m.index).split("\n").length;
    out.push({ name: m[1], text, line, endLine: line + text.split("\n").length - 1 });
  }
  return out;
}

const INTERACTIVE = /^(button|a|input|select|textarea|Button|Link|Input|Select|SelectTrigger|Textarea|Switch|Checkbox|RadioGroupItem|Toggle|TabsTrigger|DropdownMenuTrigger)$/;
const SMALL = /(?:^|[\s"'`])(?:h|size|min-h)-(?:4|5|6|7|8|9|10)(?=[\s"'`]|$)/;
const findings = [];
const add = (sev, file, line, rule, text) => findings.push({ sev, file, line, rule, text: text.replace(/\s+/g, " ").slice(0, 90) });

for (const [file, lines] of targets) {
  const abs = join(root, file);
  if (!existsSync(abs)) continue;
  const src = readFileSync(abs, "utf8");
  const touched = (t) => !lines || Array.from({ length: t.endLine - t.line + 1 }, (_, k) => t.line + k).some((l) => lines.has(l));
  const all = tags(src);

  for (const t of all) {
    if (!touched(t)) continue;
    const a = t.text;
    const named = /aria-label(ledby)?=|title=/.test(a);
    if (!isPrimitive(file) && /^(button|input|select|textarea)$/.test(t.name)) {
      // Native select and radio/checkbox/file/hidden inputs can be legitimate; buttons and text fields have @udo/ui versions.
      const soft = t.name === "select" || (t.name === "input" && /type=["'](radio|checkbox|file|hidden|range|color)["']/.test(a));
      add(soft ? "WARN" : "FAIL", file, t.line, "3 raw element: use @udo/ui", a);
    }
    if (/^(img|Image)$/.test(t.name) && !/\balt=/.test(a)) add("FAIL", file, t.line, "6 image without alt", a);
    if (t.name === "Button" && /size=["'{]*icon/.test(a) && !named) add("FAIL", file, t.line, "6 icon button without aria-label", a);
    if (/^(div|span|li|img|svg)$/.test(t.name) && /\bonClick=/.test(a)) add(/\brole=/.test(a) ? "WARN" : "FAIL", file, t.line, "6 click on non-interactive element", a);
    if (/\btext-\[|\bbg-\[#/.test(a)) add("FAIL", file, t.line, "4/5 arbitrary text size or colour", a);
    if (INTERACTIVE.test(t.name)) {
      const cls = (a.match(/className=(?:"[^"]*"|\{[\s\S]*?\}(?=\s|\/?>))/) || [""])[0];
      if (SMALL.test(cls) && !/min-h-\[44px\]|min-h-11|size-11|h-11/.test(cls)) add("WARN", file, t.line, "2 target under 44 px", a);
      if (t.name === "Button" && /size=["']?(xs|sm)\b/.test(a)) add("WARN", file, t.line, "2 Button size xs/sm (dense tables only)", a);
    }
  }

  // Heading hierarchy, per file: count h1, flag skipped levels.
  const heads = all.filter((t) => /^h[1-6]$/.test(t.name));
  const h1s = heads.filter((t) => t.name === "h1");
  if (h1s.length > 1 && h1s.some(touched)) add("FAIL", file, h1s[1].line, "4 more than one h1", h1s[1].text);
  for (let k = 1; k < heads.length; k++) {
    const prev = +heads[k - 1].name[1], cur = +heads[k].name[1];
    if (cur > prev + 1 && touched(heads[k])) add("WARN", file, heads[k].line, `4 heading skips h${prev} -> h${cur}`, heads[k].text);
  }
}

const fails = findings.filter((f) => f.sev === "FAIL").length;
const scope = args.length ? args.join(", ") : `lines added vs ${base}`;
console.log(`ui-check: ${targets.size} .tsx files (${scope}): ${fails} FAIL, ${findings.length - fails} WARN`);
if (findings.length) {
  console.log("\n| Sev | Where | Rule | Code |\n|---|---|---|---|");
  for (const f of findings.sort((x, y) => (x.sev === y.sev ? 0 : x.sev === "FAIL" ? -1 : 1)))
    console.log(`| ${f.sev} | ${f.file}:${f.line} | ${f.rule} | \`${f.text.replace(/\|/g, "\\|").replace(/`/g, "'")}\` |`);
  console.log("\nRule numbers refer to the UI contract in .claude/agents/ui-builder.md.");
}
process.exit(fails ? 1 : 0);
