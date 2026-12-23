import { expect, it } from "vitest";
import { formatMoney } from "./money";

it("groups thousands and keeps the sign on the same line", () => {
  expect([0, 38000, 1060000, 123456789].map(formatMoney)).toEqual(["0\u00a0₴", "380\u00a0₴", "10\u00a0600\u00a0₴", "1\u00a0234\u00a0568\u00a0₴"]);
});
