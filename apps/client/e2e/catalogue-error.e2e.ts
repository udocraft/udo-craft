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

    // Each of these was once ignored: orders got a made-up colour or no print area.
    for (const part of ["product-color-variants", "materials", "print-zones"]) {
      test(`no order can start without ${part}`, async ({ page }) => {
        await prepare(page);
        const product = { id: "p1", slug: "tee", name: "Tee", is_active: true, base_price_cents: 40000, images: {}, available_sizes: ["M"], discount_grid: [] };
        const variant = (id: string, material: string) => ({ id, product_id: "p1", material_id: material, images: {}, is_active: true, sort_order: 0 });
        const answers: Record<string, unknown> = {
          "products?active=true": [product],
          "product-color-variants": [variant("v1", "m1"), variant("v2", "m2")],
          materials: [{ id: "m1", name: "White", hex_code: "#ffffff" }, { id: "m2", name: "Navy", hex_code: "#1f2a44" }],
          "print-zones": [],
        };
        for (const [name, json] of Object.entries(answers)) await page.route(`**/api/${name}`, (route) => route.fulfill({ json }));
        await page.route(`**/api/${part}`, (route) => route.fulfill({ status: 500, json: { error: "down" } }));
        const lines = () => page.evaluate(() => (JSON.parse(sessionStorage.getItem("client-order-draft") ?? "{}").cart ?? []).map((l: { color: string }) => l.color));

        await page.goto("/order?product=tee&add=1&size=M&color=Navy&variant=v2");
        const alert = page.getByRole("alert").filter({ hasText: FAILED });
        await expect(alert).toBeVisible();
        expect(await lines()).toEqual([]);

        await page.unroute(`**/api/${part}`);
        await page.route(`**/api/${part}`, (route) => route.fulfill({ json: answers[part] }));
        await alert.getByRole("button", { name: "Try again" }).click();
        await expect.poll(lines).toEqual(["Navy"]);
      });
    }

    test("products still show without size tables and categories", async ({ page }) => {
      await prepare(page);
      const list = await (await page.request.get("/api/products?active=true")).json();
      test.skip(!Array.isArray(list) || list.length === 0, "no active products");
      for (const part of ["size-charts", "categories"]) await page.route(`**/api/${part}`, (route) => route.fulfill({ status: 500, json: {} }));
      await page.goto("/order");
      await expect(page.locator("main").getByText(list[0].name).first()).toBeVisible();
      await expect(page.getByText(FAILED)).toHaveCount(0);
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
