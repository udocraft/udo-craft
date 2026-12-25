import { expect, test, type Locator, type Page } from "@playwright/test";
import { productPath, seedCart } from "./helpers";

test.use({ viewport: { width: 1280, height: 800 } });

/** Press Tab until `predicate` matches the focused element, or fail after `max` presses. */
async function tabUntil(page: Page, predicate: string, max = 25) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    const hit = await page.evaluate((sel) => document.activeElement?.matches(sel) ?? false, predicate);
    if (hit) return i + 1;
  }
  throw new Error(`"${predicate}" not reached within ${max} Tab presses`);
}

test.describe("keyboard only", () => {
  test("skip link is the first stop and moves focus into <main>", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await page.keyboard.press("Tab");
    const skip = page.locator("a.skip-link");
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
    // Next Tab lands inside <main>, past the header.
    await page.keyboard.press("Tab");
    const inMain = await page.evaluate(() => !!document.activeElement?.closest("main"));
    expect(inMain).toBe(true);
  });

  test("header CTA is reached before leaving the header and shows a focus ring", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    // Desktop header: the "design merch" CTA links to /order.
    // How many stops come first depends on the contacts set in admin, so there is no fixed count.
    await tabUntil(page, 'nav a[href$="/order"], main *', 40);
    expect(await page.evaluate(() => !!document.activeElement?.closest("header")), "focus left the header first").toBe(true);
    const outline = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const s = getComputedStyle(el);
      return { outlineStyle: s.outlineStyle, outlineWidth: parseFloat(s.outlineWidth), boxShadow: s.boxShadow };
    });
    const visible = (outline.outlineStyle !== "none" && outline.outlineWidth >= 2) || outline.boxShadow !== "none";
    expect(visible, JSON.stringify(outline)).toBe(true);
  });

  test("FAQ <details> toggle with Enter and Space", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const first = page.locator("#faq details").first();
    const summary = first.locator("summary");
    await summary.focus();
    await expect(summary).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(first).toHaveAttribute("open", "");
    await page.keyboard.press("Space");
    await expect(first).not.toHaveAttribute("open", "");
  });

  test("product card link shows a focus ring on the whole card", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const link = page.locator('#catalog a[href*="/products/"]').first();
    test.skip((await link.count()) === 0, "no products in the catalog");
    await link.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(link).toBeFocused();
    const ring = await link.evaluate((el) => getComputedStyle(el, "::after").boxShadow);
    expect(ring, "stretched link must draw a visible ring on focus-visible").not.toBe("none");
  });

  test("checkout: empty submit focuses the first invalid field and names the error", async ({ page }) => {
    await seedCart(page, "contact");
    await page.goto("/order", { waitUntil: "networkidle" });
    await page.locator("aside button").filter({ hasText: /confirm/i }).click();
    const name = page.locator("#order-name");
    await expect(name).toBeFocused();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#order-name-error")).toBeVisible();
  });

  test("checkout: delivery radios move with arrow keys; Nova Poshta city and branch by keyboard", async ({ page }) => {
    // Stub the lookup so the test does not depend on the carrier's API.
    await page.route("**/api/nova-poshta?**", (route) => {
      const isCity = route.request().url().includes("type=cities");
      return route.fulfill({ json: { options: [isCity ? { ref: "11111111-1111-4111-8111-111111111111", label: "Lviv" } : { ref: "w1", label: "Branch 1" }] } });
    });
    await seedCart(page, "contact");
    await page.goto("/order", { waitUntil: "networkidle" });

    const radios = page.locator('input[name="delivery"]');
    await radios.nth(0).focus();
    await page.keyboard.press("ArrowDown");
    await expect(radios.nth(1)).toBeChecked();
    await page.keyboard.press("ArrowUp");
    await expect(radios.nth(0)).toBeChecked();

    const lookup = page.locator('input[role="combobox"]');
    await lookup.fill("Lv");
    await expect(page.getByRole("option", { name: "Lviv" })).toBeVisible();
    await page.keyboard.press("Enter");
    // Branch list opens for the chosen city; the field takes focus by itself.
    await expect(lookup).toBeFocused();
    await lookup.fill("1");
    await expect(page.getByRole("option", { name: "Branch 1" })).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Lviv, Branch 1")).toBeVisible();
  });

  test("cart sheet: opens from the header, traps focus, Esc closes and returns focus", async ({ page }) => {
    await seedCart(page);
    await page.goto("/", { waitUntil: "networkidle" });
    const trigger = page.locator("nav button").filter({ has: page.locator("svg.lucide-shopping-bag") }).first();
    await trigger.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleName(/.+/);
    // Focus stays inside the dialog while tabbing.
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      // Poll: base-ui moves focus through a guard element for a frame when it wraps.
      await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("mobile menu sheet: Esc closes and returns focus to the burger", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.addInitScript(() => localStorage.setItem("udo_consent", "denied"));
    await page.goto("/", { waitUntil: "networkidle" });
    const burger = page.locator("nav button[aria-expanded]").last();
    await burger.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(burger).toBeFocused();
  });

  test("product tabs follow the arrow-key pattern", async ({ page, request }) => {
    const path = await productPath(request);
    test.skip(!path, "no active product to test");
    await page.goto(path!, { waitUntil: "networkidle" });
    const tabs = page.getByRole("tab"); // cm / inches switch of the size table
    test.skip((await tabs.count()) === 0, "the product has no size table");
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
    await tabs.first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(1)).toBeFocused();
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowLeft");
    await expect(tabs.first()).toBeFocused();
    // Wrap-around, as implemented.
    await page.keyboard.press("ArrowLeft");
    await expect(tabs.last()).toBeFocused();
    // Only the selected tab is in the Tab order (roving tabindex).
    await expect(tabs.first()).toHaveAttribute("tabindex", "-1");
    await expect(tabs.last()).toHaveAttribute("tabindex", "0");
  });
});

test.describe("rows wider than a phone scroll with the arrow keys", () => {
  test.use({ viewport: { width: 375, height: 800 } });

  /** Focus the row as a keyboard user would see it, then scroll it. */
  async function scrollsWithArrows(row: Locator) {
    await row.scrollIntoViewIfNeeded();
    await row.focus();
    await expect(row).toBeFocused();
    await row.press("ArrowRight");
    await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  }

  test("customer reviews", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await scrollsWithArrows(page.locator("#reviews-track"));
  });

  test("size table", async ({ page, request }) => {
    const path = await productPath(request);
    test.skip(!path, "no active product to test");
    await page.goto(path!, { waitUntil: "networkidle" });
    const row = page.locator('#sizes [role="region"]');
    test.skip((await row.count()) === 0, "the product has no size table");
    await scrollsWithArrows(row.first());
  });

  /** Open the size chart pop-up with the keyboard. The chart is stubbed, so the test does not depend on the catalog. */
  async function openSizeChart(page: Page, path: string, chart: { rows: Record<string, string>[]; image_url: string | null }) {
    await page.addInitScript(() => localStorage.setItem("udo_consent", "denied"));
    await page.route("**/rest/v1/size_charts?**", (route) =>
      route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { id: "chart", name: "Test chart", ...chart } }),
    );
    await page.goto(path, { waitUntil: "networkidle" });
    const trigger = page.getByRole("button", { name: "Size chart" });
    test.skip((await trigger.count()) === 0, "the product has no size chart");
    await trigger.focus();
    await page.keyboard.press("Enter");
    return page.getByRole("dialog", { name: "Test chart" });
  }

  test("size chart pop-up: Tab reaches the table, arrows scroll it both ways", async ({ page, request }) => {
    const path = await productPath(request);
    test.skip(!path, "no active product to test");
    const columns = ["Size", "Chest width", "Waist width", "Hip width", "Sleeve length", "Body length"];
    const rows = Array.from({ length: 20 }, (_, i) => Object.fromEntries(columns.map((c) => [c, String(40 + i)])));
    const dialog = await openSizeChart(page, path!, { rows, image_url: null });
    await expect(dialog.locator("table")).toBeVisible();

    await tabUntil(page, '[role="dialog"] [role="region"]', 5);
    const region = dialog.getByRole("region", { name: "Size chart" });
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => region.evaluate((el) => el.parentElement!.closest(".overflow-auto")!.scrollTop)).toBeGreaterThan(0);
  });

  test("size chart pop-up: a picture without a table scrolls on a short screen", async ({ page, request }) => {
    const path = await productPath(request);
    test.skip(!path, "no active product to test");
    await page.setViewportSize({ width: 800, height: 375 });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"/>';
    const dialog = await openSizeChart(page, path!, { rows: [], image_url: `data:image/svg+xml,${encodeURIComponent(svg)}` });
    await expect(dialog.getByRole("img", { name: /Test chart/ })).toBeVisible();

    await tabUntil(page, '[role="dialog"] [role="region"]', 5);
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => dialog.getByRole("region").evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  });
});
