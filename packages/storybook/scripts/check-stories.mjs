#!/usr/bin/env node
/**
 * Keeps Storybook honest. Needs a build first: `npm run build`.
 *  1. every component in packages/ui, and every admin-only one, has a story file
 *  2. every story renders in the Client and Admin views without errors
 *  3. axe finds no serious or critical WCAG A/AA problem
 * Uses the installed Chrome when PW_CHANNEL=chrome. Pass text to check only matching
 * stories, e.g. `npm run check -- Button`.
 */
import { createReadStream, existsSync, readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { basename, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { AxeBuilder } from "@axe-core/playwright";
import { chromium } from "@playwright/test";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "storybook-static");
const names = (dir) => readdirSync(resolve(root, dir)).filter((f) => f.endsWith(".tsx")).map((f) => basename(f, ".tsx"));

// Analytics loader, no visual output.
const NO_STORY = new Set(["ClarityInit"]);
const shared = [...names("../ui/components/ui"), ...names("../ui/components")];
const admin = names("../../apps/admin/src/components/ui").filter((n) => !shared.includes(n));
const stories = new Set(readdirSync(join(root, "src"), { recursive: true }).filter((f) => f.endsWith(".stories.tsx")).map((f) => basename(f, ".stories.tsx")));
const missing = [...shared, ...admin].filter((n) => !stories.has(n) && !NO_STORY.has(n));
if (missing.length) console.error(`No story for: ${missing.join(", ")}`);

if (!existsSync(join(dist, "iframe.html"))) throw new Error("Run `npm run build` first");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff": "font/woff" };
const server = createServer((req, res) => {
  const file = resolve(dist, `.${decodeURIComponent(new URL(req.url, "http://x").pathname)}`);
  if (!file.startsWith(dist + sep) || !existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Cache-Control": "max-age=600" });
  createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const base = `http://127.0.0.1:${server.address().port}`;

const entries = Object.values(JSON.parse(readFileSync(join(dist, "index.json"), "utf8")).entries).filter((e) => e.type === "story" && e.title.toLowerCase().includes((process.argv[2] ?? "").toLowerCase()));
const jobs = [...entries];
const failures = [];
let total = 0;
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });

async function worker() {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  for (let e = jobs.shift(); e; e = jobs.shift()) {
    // One page load per story: the second view is switched in place, as the toolbar does.
    const views = e.title.startsWith("Admin/") ? ["Admin"] : ["Client", "Admin"];
    const page = await context.newPage();
    let errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errors.push(m.text()));
    page.on("response", (r) => r.status() >= 400 && !r.url().endsWith("/favicon.ico") && errors.push(`${r.status()} ${r.url()}`));
    for (const view of views) {
      total += 1;
      errors = [];
      try {
        if (view === views[0]) {
          // a11y.manual stops the addon running its own axe pass on top of ours.
          await page.goto(`${base}/iframe.html?id=${e.id}&viewMode=story&globals=theme:${view};a11y.manual:!true`);
          await page.waitForFunction(() => document.body.classList.contains("sb-show-errordisplay") || (document.body.classList.contains("sb-show-main") && document.querySelector("#storybook-root")?.childElementCount), null, { timeout: 15000 });
        } else {
          await page.evaluate((theme) => window.__STORYBOOK_ADDONS_CHANNEL__.emit("updateGlobals", { globals: { theme } }), view);
        }
        // The theme addon sets the attribute in an effect, just after the story renders.
        await page.waitForFunction((v) => document.documentElement.dataset.app === v, view.toLowerCase(), { timeout: 5000 });
        await page.waitForTimeout(250);
        if (await page.evaluate(() => document.body.classList.contains("sb-show-errordisplay"))) errors.push(await page.locator("#error-message").innerText());
        const { violations } = await new AxeBuilder({ page }).exclude("[data-base-ui-focus-guard]").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
        for (const v of violations) if (["serious", "critical"].includes(v.impact)) errors.push(`axe ${v.id}: ${v.nodes.slice(0, 2).map((n) => `${n.target.join(" ")} (${(n.any[0]?.message ?? "").slice(0, 110)})`).join("; ")}`);
      } catch (err) {
        errors.push(err.message.split("\n")[0]);
      }
      if (errors.length) failures.push(`${e.title}/${e.name} [${view}]\n    ${[...new Set(errors)].join("\n    ")}`);
    }
    await page.close();
  }
  await context.close();
}

await Promise.all(Array.from({ length: 5 }, worker));
await browser.close();
server.close();
console.log(`${total - failures.length}/${total} story views pass (${entries.length} stories)`);
for (const f of failures.sort()) console.error(`FAIL ${f}`);
process.exit(failures.length || missing.length ? 1 : 0);
