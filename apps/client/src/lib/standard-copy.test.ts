import { expect, it } from "vitest";
import { DEFAULT_PRODUCT_BADGES, DEFAULT_PRODUCT_MARKETING_META } from "@udo/shared";
import uk from "../../messages/uk.json";
import de from "../../messages/de.json";
import { standardCopyTranslator } from "./standard-copy";

const toGerman = standardCopyTranslator(uk.productStandard, de.productStandard);

it("knows every standard product text from @udo/shared", () => {
  const { feature_groups, promo_note, delivery_note, file_guidelines } = DEFAULT_PRODUCT_MARKETING_META;
  const texts = [
    promo_note,
    delivery_note,
    file_guidelines,
    ...DEFAULT_PRODUCT_BADGES.map((b) => b.label),
    ...feature_groups.flatMap((g) => [g.title, ...g.items.flatMap((i) => [i.title, i.description ?? ""])]),
  ].filter(Boolean);
  const known = Object.values(uk.productStandard);
  expect(texts.filter((text) => !known.includes(text))).toEqual([]);
});

it("translates standard texts and leaves an admin's own text alone", () => {
  expect(toGerman("Контроль якості")).toBe("Qualitätskontrolle");
  expect(toGerman("Власний текст")).toBe("Власний текст");
});
