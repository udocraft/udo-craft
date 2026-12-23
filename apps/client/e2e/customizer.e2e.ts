import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SCREENS = [
  { name: "phone", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
] as const;

/** Opens the editor for the first product that has sizes. Nothing is ever sent to the server. */
async function openEditor(page: Page): Promise<boolean> {
  await page.route("**/api/**", (route) => (route.request().method() === "GET" ? route.continue() : route.abort()));
  await page.addInitScript(() => {
    localStorage.setItem("udo_consent", "denied");
    localStorage.setItem("udo_customizer_tour_v1", "1");
  });
  const res = await page.request.get("/api/products?active=true");
  const products = (await res.json()) as { id: string; available_sizes?: string[] }[];
  const product = products.find((p) => p.available_sizes?.length);
  if (!product) return false;
  await page.goto(`/order?product=${product.id}`, { waitUntil: "networkidle" });
  await expect(page.locator("canvas.upper-canvas")).toBeVisible();
  return true;
}

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    // Ready-made texts are shown in the ink colours they print in; each has a readable label below.
    .exclude('button > span.truncate[aria-hidden="true"]')
    .analyze();
  const blocking = violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({ id: v.id, targets: v.nodes.slice(0, 5).map((n) => n.target.join(" ")) }));
  expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
}

for (const screen of SCREENS) {
  test.describe(`customizer on ${screen.name}`, () => {
    test.use({ viewport: { width: screen.width, height: screen.height }, actionTimeout: 8_000 });

    test("add text, undo, choose a size, and get to the order button", async ({ page }) => {
      test.skip(!(await openEditor(page)), "no active product with sizes");
      const undo = page.getByRole("button", { name: "Undo", exact: true });
      const buy = page.locator("[data-tour=actions]");
      await expect(undo).toBeDisabled();
      await expect(buy).toBeInViewport();
      await audit(page);
      // The page behind the editor cannot be reached with the keyboard.
      expect(await page.locator("#main").evaluate((el) => el.closest("[inert]") !== null)).toBe(true);

      await page.locator("nav button", { hasText: "Text" }).click();
      await page.getByRole("button", { name: "Add a text block" }).click();
      const text = page.getByRole("textbox", { name: "Text", exact: true });
      await audit(page);
      await text.fill("Team 2027");
      await expect(buy).toBeInViewport();

      await undo.click();
      await expect(undo).toBeEnabled();
      await page.getByRole("button", { name: "Redo", exact: true }).click();
      await expect(text).toHaveValue("Team 2027");

      const askForSize = await buy.innerText();
      await buy.click();
      const sizes = page.getByRole("group", { name: "Size", exact: true });
      await sizes.getByRole("button").first().click();
      await expect(buy).not.toHaveText(askForSize);
      await expect(buy).toBeInViewport();
      await audit(page);
    });
  });
}
