import { expect, it } from "vitest";
import { createTranslator } from "next-intl";
import { DEFAULT_PRODUCT_BADGES, DEFAULT_PRODUCT_MARKETING_META } from "@udo/shared";
import uk from "../../messages/uk.json";
import de from "../../messages/de.json";
import { isMinOrderBadge, standardCopyTranslator } from "./standard-copy";

const toGerman = standardCopyTranslator(uk.productStandard, de.productStandard);

it("knows every standard product text from @udo/shared", () => {
  const { feature_groups, promo_note, delivery_note, file_guidelines } = DEFAULT_PRODUCT_MARKETING_META;
  const texts = [
    promo_note,
    delivery_note,
    file_guidelines,
    ...DEFAULT_PRODUCT_BADGES.map((b) => b.label).filter((label) => !isMinOrderBadge(label)),
    ...feature_groups.flatMap((g) => [g.title, ...g.items.flatMap((i) => [i.title, i.description ?? ""])]),
  ].filter(Boolean);
  const known = Object.values(uk.productStandard);
  expect(texts.filter((text) => !known.includes(text))).toEqual([]);
});

it("translates standard texts and leaves an admin's own text alone", () => {
  expect(toGerman("Контроль якості")).toBe("Qualitätskontrolle");
  expect(toGerman("Власний текст")).toBe("Власний текст");
});

it("shows the minimum-order badge with the product's own minimum", () => {
  expect(DEFAULT_PRODUCT_MARKETING_META.min_order_qty).toBe(1);
  expect(isMinOrderBadge(DEFAULT_PRODUCT_BADGES[0].label)).toBe(true);
  expect(isMinOrderBadge("Від 10 одиниць")).toBe(true); // saved into products before the default changed
  expect(isMinOrderBadge("Від 5 одиниць")).toBe(false);

  const t = createTranslator({ locale: "uk", messages: uk, namespace: "product" });
  expect([1, 10, 21].map((min) => t("minQty", { min }))).toEqual(["Від однієї речі", "Від 10 одиниць", "Від 21 одиниці"]);
  const tMeta = createTranslator({ locale: "de", messages: de, namespace: "meta" });
  expect(tMeta("productDescription", { name: "X", min: 1 })).toMatch(/ab einem Stück\.$/);
});
