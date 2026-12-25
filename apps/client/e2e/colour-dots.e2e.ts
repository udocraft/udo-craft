import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 800 }, hasTouch: true });

test("tapping the edge of a colour dot on a product card picks that colour", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("udo_consent", "denied"));
  await page.goto("/", { waitUntil: "networkidle" });
  const dots = page.locator('#catalog [role="group"] button[aria-pressed][title]');
  test.skip((await dots.count()) < 2, "no product with two colours");
  await dots.nth(1).tap();
  await expect(dots.nth(1)).toHaveAttribute("aria-pressed", "true");

  // 6 px right of the centre: still on the first 16 px dot, next to the second one.
  await dots.first().scrollIntoViewIfNeeded();
  const box = (await dots.first().boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2 + 6, box.y + box.height / 2);
  await expect(dots.first()).toHaveAttribute("aria-pressed", "true");
});
