import { describe, expect, it } from "vitest";
import { clientHref, clientKey, findClient } from "./links";

describe("clientKey", () => {
  it("prefers the KeyCRM id, then email, then phone", () => {
    expect(clientKey({ id: "1", customer_data: { keycrm_client_id: 7, email: "a@b.c" } })).toBe("keycrm:7");
    expect(clientKey({ id: "1", customer_data: { email: " a@b.c ", phone: "0501112233" } })).toBe("a@b.c");
  });
  it("treats one phone written in two ways as one client", () => {
    const key = clientKey({ id: "1", customer_data: { phone: "+380 50 111 22 33" } });
    expect(key).toBe(clientKey({ id: "2", customer_data: { phone: "0501112233" } }));
  });
  it("keeps orders without contacts apart", () => {
    expect(clientKey({ id: "1", customer_data: { phone: "12" } })).not.toBe(clientKey({ id: "2", customer_data: null }));
  });
});

describe("findClient", () => {
  const clients = [{ key: "keycrm:7", email: "Ira@Example.com" }, { key: "x@y.z", email: "x@y.z" }, { key: "phone:1", email: "" }];
  it("finds a KeyCRM client by email in any case", () => {
    expect(findClient(clients, "ira@example.com")?.key).toBe("keycrm:7");
  });
  it("does not match a client without an email to an empty key", () => {
    expect(findClient(clients, "")).toBeUndefined();
  });
  it("makes an address that survives special characters", () => {
    expect(clientHref("a+b@c.d")).toBe("/clients/a%2Bb%40c.d");
  });
});
