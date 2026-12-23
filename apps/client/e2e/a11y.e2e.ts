import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { STATIC_PAGES, VIEWPORTS, productPath, seedCart } from "./helpers";

/** Visible words of the home page statement; screen readers get a separate plain sentence. */
const STATEMENT_WORDS = '#statement-heading > span[aria-hidden="true"]';
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];

/** Plan.md Phase 5: 0 serious/critical. Lesser findings are attached, not failed. */
async function audit(page: Page, testInfo: TestInfo, { include, exclude }: { include?: string; exclude?: string } = {}) {
  const axe = new AxeBuilder({ page }).withTags(WCAG_TAGS);
  if (include) axe.include(include);
  if (exclude) axe.exclude(exclude);
  const results = await axe.analyze();
  const summary = results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.length,
    targets: v.nodes.slice(0, 5).map((n) => n.target.join(" ")),
  }));
  await testInfo.attach("axe-violations.json", { body: JSON.stringify(summary, null, 2), contentType: "application/json" });
  const blocking = summary.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
  const minor = summary.filter((v) => !blocking.includes(v));
  if (minor.length) testInfo.annotations.push({ type: "axe-minor", description: minor.map((v) => `${v.id}(${v.impact})`).join(", ") });
}

for (const viewport of VIEWPORTS) {
  test.describe(`axe @ ${viewport.name}px`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    for (const { name, path } of STATIC_PAGES) {
      test(name, async ({ page }, testInfo) => {
        await page.goto(path, { waitUntil: "networkidle" });
        const isHome = name.startsWith("home");
        await audit(page, testInfo, isHome ? { exclude: STATEMENT_WORDS } : {});
        if (!isHome) return;

        // The big sentence fills in from faint to full while it is scrolled into view,
        // so its contrast is measured where the filling ends.
        const words = page.locator(`${STATEMENT_WORDS} span[style*="opacity"]`);
        await expect(words.first()).toBeAttached();
        await page.locator("#statement-heading").evaluate((el) => {
          window.scrollBy({ top: el.getBoundingClientRect().bottom - window.innerHeight * 0.4, behavior: "instant" });
        });
        await expect.poll(() => words.evaluateAll((els) => Math.min(...els.map((el) => Number(getComputedStyle(el).opacity))))).toBe(1);
        await audit(page, testInfo, { include: "#statement-heading" });
      });
    }

    test("order catalog", async ({ page }, testInfo) => {
      await page.goto("/order", { waitUntil: "networkidle" });
      await expect(page.locator("main")).toBeVisible();
      await audit(page, testInfo);
    });

    test("checkout", async ({ page }, testInfo) => {
      await seedCart(page, "contact");
      await page.goto("/order", { waitUntil: "networkidle" });
      await expect(page.locator("#order-name")).toBeVisible();
      await audit(page, testInfo);
    });

    test("cart", async ({ page }, testInfo) => {
      await seedCart(page);
      await page.goto("/cart", { waitUntil: "networkidle" });
      await expect(page.getByText("Test tee")).toBeVisible();
      await audit(page, testInfo);
    });

    test("product page", async ({ page, request }, testInfo) => {
      const path = await productPath(request);
      test.skip(!path, "no active product to test");
      await page.goto(path!, { waitUntil: "networkidle" });
      await audit(page, testInfo);
    });
  });
}
