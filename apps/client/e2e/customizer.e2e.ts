import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SCREENS = [
  { name: "phone", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
] as const;

/** Opens the editor for the first product with a price and sizes. Nothing is ever sent to the server. */
async function openEditor(page: Page): Promise<boolean> {
  await page.route("**/api/**", (route) => (route.request().method() === "GET" ? route.continue() : route.abort()));
  await page.addInitScript(() => {
    localStorage.setItem("udo_consent", "denied");
    localStorage.setItem("udo_customizer_tour_v1", "1");
  });
  const res = await page.request.get("/api/products?active=true");
  const products = (await res.json()) as { id: string; base_price_cents: number; available_sizes?: string[] }[];
  const product = products.find((p) => p.base_price_cents > 0 && (p.available_sizes?.length ?? 0) > 1);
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
      // While a layer is open the main button finishes the layer; ordering comes back after that.
      const done = page.getByRole("button", { name: "Done" });
      await expect(done).toHaveCount(1);
      await expect(done).toBeInViewport();
      await expect(buy).toHaveCount(0);

      await undo.click();
      await expect(undo).toBeEnabled();
      await page.getByRole("button", { name: "Redo", exact: true }).click();
      await expect(text).toHaveValue("Team 2027");

      // A double click on "Done" does not press the order button that takes its place.
      await done.dblclick();
      await expect(done).toHaveCount(0);
      await expect(buy).toBeInViewport();
      const sizeChoice = page.getByRole("group", { name: "Size", exact: true });
      if (screen.name === "phone") await expect(sizeChoice).toHaveCount(0);

      const askForSize = await buy.innerText();
      await buy.click();
      const sizes = page.getByRole("group", { name: "Size", exact: true });
      await sizes.getByRole("button").first().click();
      await expect(buy).not.toHaveText(askForSize);
      await expect(buy).toBeInViewport();
      await audit(page);
    });

    test("the last change is kept when the page closes at once", async ({ page }) => {
      test.skip(!(await openEditor(page)), "no active product with sizes");
      await page.locator("nav button", { hasText: "Text" }).click();
      await page.getByRole("button", { name: "Add a text block" }).click();
      await page.getByRole("textbox", { name: "Text", exact: true }).fill("Team 2027");
      await page.reload();
      await expect(page.locator("canvas.upper-canvas")).toBeVisible();
      const saved = await page.evaluate(() => Object.entries(localStorage).find(([k]) => k.startsWith("udo_customizer_draft_"))?.[1] ?? "");
      expect(saved).toContain("Team 2027");
    });

    test("leaving says what is kept and what is lost", async ({ page }) => {
      test.skip(!(await openEditor(page)), "no active product with sizes");
      const leave = page.getByRole("dialog", { name: "Leave the editor?" });
      const back = page.getByRole("button", { name: "Back", exact: true }).first();
      await page.locator("nav button", { hasText: "Text" }).click();
      await page.getByRole("button", { name: "Add a text block" }).click();
      await page.getByRole("textbox", { name: "Text", exact: true }).fill("Team 2027");
      if (screen.name === "phone") await page.getByRole("button", { name: "Done" }).click();
      await back.click();
      await expect(leave).toContainText("saved on this device for 7 days");
      await audit(page);
      await leave.getByRole("button", { name: "Stay" }).click();

      // Uploads never finish here: openEditor stops every request that sends something.
      await page.locator("nav button", { hasText: "File" }).click();
      const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
      await page.locator('input[type="file"]').first().setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
      // On phones the new picture's settings cover the layers button.
      await expect(page.getByRole("button", { name: "Duplicate" }).first()).toBeVisible();
      if (screen.name === "phone") await page.getByRole("button", { name: "Done" }).click();
      await expect(page.getByRole("button", { name: "Layers: 2" })).toBeVisible();
      await back.click();
      await expect(leave).toContainText("has not finished uploading");
      await leave.getByRole("button", { name: "Leave" }).click();
      await expect(page.locator("canvas.upper-canvas")).toHaveCount(0);
      const saved = await page.evaluate(() => Object.entries(localStorage).find(([k]) => k.startsWith("udo_customizer_draft_"))?.[1] ?? "{}");
      expect(JSON.parse(saved).layers).toHaveLength(1);
    });

    test("order several sizes, keep them in the cart as one design, and edit it", async ({ page }) => {
      test.skip(!(await openEditor(page)), "no active product with sizes");
      const buy = page.locator("[data-tour=actions]");
      // The switch is in the middle of the screen, undo and redo come right before share.
      const mode = (await page.getByRole("group", { name: "View mode" }).boundingBox())!;
      expect(Math.abs(mode.x + mode.width / 2 - screen.width / 2)).toBeLessThan(2);

      if (screen.name === "phone") await page.locator("button[data-tour=price]").click();
      await page.getByRole("button", { name: "Several sizes and colours" }).click();
      const cells = page.locator("fieldset input");
      test.skip((await cells.count()) < 2, "the product has one size");
      await expect(buy).toHaveText("Enter quantities");
      await buy.click();
      await expect(cells.first()).toBeFocused();
      await cells.nth(0).fill("4");
      await cells.nth(1).fill("6");
      await audit(page);
      await expect(buy).toHaveText(/^Add/);
      await buy.click();
      await expect(buy).toBeHidden({ timeout: 20_000 });

      const lines = await page.evaluate(() => JSON.parse(sessionStorage.getItem("client-order-draft")!).cart);
      expect(lines.map((l: { quantity: number }) => l.quantity)).toEqual([4, 6]);
      expect(new Set(lines.map((l: { designGroupId: string }) => l.designGroupId)).size).toBe(1);
      expect(lines[0].unitPriceCents).toBeLessThan(lines[0].productPrice);
      // A design that is in the cart does not come back as an unfinished one.
      expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("udo_customizer_draft_")))).toEqual([]);

      await page.goto("/cart");
      const design = page.locator("main li").filter({ has: page.getByRole("link", { name: "Edit" }) });
      await expect(design).toHaveCount(1);
      await design.getByRole("link", { name: "Edit" }).click();
      await expect(page.locator("canvas.upper-canvas")).toBeVisible();
      if (screen.name === "phone") await page.locator("button[data-tour=price]").click();
      await expect(cells.nth(0)).toHaveValue("4");
      await expect(cells.nth(1)).toHaveValue("6");
      // Editing a design from the cart is not autosaved, and the message says so.
      if (screen.name === "phone") await page.getByRole("button", { name: "Done" }).click();
      await page.locator("nav button", { hasText: "Text" }).click();
      await page.getByRole("button", { name: "Add a text block" }).click();
      if (screen.name === "phone") await page.getByRole("button", { name: "Done" }).click();
      await page.getByRole("button", { name: "Back", exact: true }).first().click();
      await expect(page.getByRole("dialog", { name: "Leave the editor?" })).toContainText("The design in your cart will stay as it was");
    });

    test("layers open from the button on the canvas", async ({ page }) => {
      test.skip(!(await openEditor(page)), "no active product with sizes");
      await page.locator("nav button", { hasText: "Text" }).click();
      await page.getByRole("button", { name: "Add a text block" }).click();
      await page.getByRole("textbox", { name: "Text", exact: true }).fill("Team");
      if (screen.name === "phone") await page.getByRole("button", { name: "Done" }).click();
      await page.getByRole("button", { name: "Layers: 1" }).click();
      await expect(page.locator("[data-layer-idx]")).toHaveCount(1);
      await audit(page);
      await page.keyboard.press("Escape");
      await expect(page.locator("[data-layer-idx]")).toHaveCount(0);
    });
  });
}
