import { expect, test } from "@playwright/test";
import { productPath } from "./helpers";

test.use({ viewport: { width: 375, height: 800 }, hasTouch: true });

test("the size chart link is 44 px high and does not cover the size buttons", async ({ page, request }) => {
  const path = await productPath(request);
  test.skip(!path, "no active product to test");
  await page.addInitScript(() => localStorage.setItem("udo_consent", "denied"));
  await page.goto(path!, { waitUntil: "networkidle" });
  const link = page.getByRole("button", { name: "Size chart" });
  test.skip((await link.count()) === 0, "the product has no size chart");

  await link.scrollIntoViewIfNeeded();
  const box = (await link.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.width).toBeGreaterThanOrEqual(44);
  const size = (await page.getByRole("button", { name: "M", exact: true }).boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(size.y);

  // The bottom edge, right above the size buttons, still opens the chart.
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height - 2);
  await expect(page.getByRole("dialog")).toBeVisible();
});
