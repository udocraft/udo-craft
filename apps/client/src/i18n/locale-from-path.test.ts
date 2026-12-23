import { describe, expect, it } from "vitest";
import { localeFromPath } from "./locale-from-path";

describe("localeFromPath", () => {
  it.each([
    ["/uk/products/test-tee", "uk"],
    ["/de?x=1", "de"],
    ["/products/test-tee", "en"],
    ["/en/products/test-tee", "en"],
    ["/ukraine", "en"],
    ["/", "en"],
  ])("%s is %s", (path, locale) => {
    expect(localeFromPath(path)).toBe(locale);
  });
});
