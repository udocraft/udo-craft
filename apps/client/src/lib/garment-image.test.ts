import { describe, expect, it } from "vitest";
import { garmentImageSources, garmentImageUrl } from "./garment-image";

const photo = "https://x.supabase.co/storage/v1/object/public/product-images/a b.png?v=1&x=2";

describe("garmentImageUrl", () => {
  it("asks the optimizer for a resized copy with the address encoded", () => {
    const url = new URL(garmentImageUrl(photo, 640), "https://shop.test");
    expect(url.pathname).toBe("/_next/image");
    expect(url.searchParams.get("url")).toBe(photo);
    expect(url.searchParams.get("w")).toBe("640");
  });

  it("leaves local previews alone", () => {
    expect(garmentImageUrl("blob:abc")).toBe("blob:abc");
    expect(garmentImageUrl("data:image/png;base64,AA")).toBe("data:image/png;base64,AA");
    expect(garmentImageUrl("")).toBe("");
  });
});

describe("garmentImageSources", () => {
  it("falls back to the proxy for remote photos", () => {
    const [first, second, ...rest] = garmentImageSources(photo);
    expect(first).toContain("/_next/image?");
    expect(second).toBe(`/api/proxy-image?url=${encodeURIComponent(photo)}`);
    expect(rest).toEqual([]);
  });

  it("falls back to the file itself for photos on our own site", () => {
    expect(garmentImageSources("/img/tee.png")[1]).toBe("/img/tee.png");
  });

  it("has nothing to try without a photo", () => {
    expect(garmentImageSources("")).toEqual([]);
  });
});
