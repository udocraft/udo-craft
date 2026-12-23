import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SCREENS = [
  { name: "phone", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
] as const;
const PRODUCTS = "**/api/products?active=true";
const FAILED = "Couldn't load the catalog";
const EMPTY = "No products in this category yet";

/** Nothing is ever sent to the server. */
async function prepare(page: Page) {
  await page.route("**/api/**", (route) => (route.request().method() === "GET" ? route.continue() : route.abort()));
  await page.addInitScript(() => {
    localStorage.setItem("udo_consent", "denied");
    localStorage.setItem("udo_customizer_tour_v1", "1");
  });
}

for (const screen of SCREENS) {
  test.describe(`catalogue on ${screen.name}`, () => {
    test.use({ viewport: { width: screen.width, height: screen.height }, actionTimeout: 8_000 });

    test("a failed load says so, and trying again opens the chosen product", async ({ page }) => {
      await prepare(page);
      const list = (await (await page.request.get("/api/products?active=true")).json()) as { id: string }[];
      test.skip(!Array.isArray(list) || list.length === 0, "no active products");

      await page.route(PRODUCTS, (route) => route.fulfill({ status: 500, json: { error: "down" } }));
      await page.goto(`/order?product=${list[0].id}`);
      const alert = page.getByRole("alert").filter({ hasText: FAILED });
      await expect(alert).toBeVisible();
      await expect(page.getByText(EMPTY)).toHaveCount(0);
      const { violations } = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);

      // Still down, now without any connection: the message stays.
      await page.unroute(PRODUCTS);
      await page.route(PRODUCTS, (route) => route.abort());
      await alert.getByRole("button", { name: "Try again" }).click();
      await expect(alert).toBeVisible();

      await page.unroute(PRODUCTS);
      await alert.getByRole("button", { name: "Try again" }).click();
      await expect(page.locator("canvas.upper-canvas")).toBeVisible();
      await expect(alert).toHaveCount(0);
    });

    test("a catalogue that really is empty says there are no products", async ({ page }) => {
      await prepare(page);
      await page.route(PRODUCTS, (route) => route.fulfill({ json: [] }));
      await page.goto("/order");
      await expect(page.getByText(EMPTY)).toBeVisible();
      await expect(page.getByText(FAILED)).toHaveCount(0);
    });

    test("the cart and checkout stay usable when the catalogue fails", async ({ page }) => {
      await prepare(page);
      await page.addInitScript(() => {
        if (sessionStorage.getItem("client-order-draft")) return;
        const line = { productId: "p", productName: "Raglan", productImage: "", productPrice: 40000, unitPriceCents: 40000, printCostCents: 0, quantity: 2, size: "M", color: "Black", layers: [] };
        sessionStorage.setItem("client-order-draft", JSON.stringify({ step: "contact", cart: [line] }));
      });
      await page.route(PRODUCTS, (route) => route.fulfill({ status: 500, json: { error: "down" } }));
      await page.goto("/order");
      await expect(page.locator("#order-name")).toBeVisible();
      await expect(page.getByText(FAILED)).toHaveCount(0);
      const kept = await page.evaluate(() => JSON.parse(sessionStorage.getItem("client-order-draft") ?? "{}").cart.length);
      expect(kept).toBe(1);
    });
  });
}
