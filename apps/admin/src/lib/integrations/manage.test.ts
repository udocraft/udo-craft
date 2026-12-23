import { beforeEach, expect, it, vi } from "vitest";
import { ProviderError, type Integration } from "@udo/shared/integrations";

const m = vi.hoisted(() => ({ current: null as Integration | null, save: vi.fn(), checkKeys: vi.fn(), connect: vi.fn(), disconnect: vi.fn() }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({}) }));
vi.mock("./check", () => ({ checkKeys: m.checkKeys, connect: m.connect, disconnect: m.disconnect }));
vi.mock("@udo/shared/integrations", async (original) => ({
  ...(await original<typeof import("@udo/shared/integrations")>()),
  getIntegration: async () => m.current,
  saveIntegration: m.save,
}));

import { mergeKeys, saveAndCheck, viewIntegration } from "./manage";

const stored: Integration = {
  provider: "monobank", source: "db", enabled: true, secrets: { token: "stored-token-0000000009999" }, config: {}, testOk: true, testMessage: null, testedAt: null,
};
beforeEach(() => { vi.resetAllMocks(); m.current = null; m.checkKeys.mockResolvedValue({ message: "ok" }); });

it("an empty secret keeps the stored one, and required fields are checked", () => {
  expect(mergeKeys("monobank", stored, { token: "  " }).secrets.token).toBe(stored.secrets.token);
  expect(() => mergeKeys("monobank", null, { token: "" })).toThrow(/Заповніть/);
  expect(mergeKeys("monobank", null, { token: "a", other: "b" })).toEqual({ secrets: { token: "a" }, config: {} });
});

it("keys that do not work never replace live ones", async () => {
  m.current = stored;
  m.checkKeys.mockRejectedValue(new ProviderError("недійсний"));
  await expect(saveAndCheck("monobank", { token: "bad" }, "u")).rejects.toThrow(/попередні ключі/);
  expect(m.save).not.toHaveBeenCalled();
});

it("keys that do not work are stored switched off, even when asked to go live", async () => {
  m.checkKeys.mockRejectedValue(new ProviderError("недійсний"));
  await saveAndCheck("monobank", { token: "bad" }, "u", true);
  expect(m.save).toHaveBeenCalledTimes(1);
  expect(m.save.mock.calls[0][1]).toMatchObject({ enabled: false, testOk: false });
});

it("saving does not switch on, and a failed connection switches off again", async () => {
  await saveAndCheck("telegram_client", { bot_token: "t" }, "u");
  expect(m.save.mock.calls[0][1]).toMatchObject({ enabled: false, testOk: true });
  expect(m.connect).not.toHaveBeenCalled();
  m.connect.mockRejectedValue(new ProviderError("webhook"));
  await expect(saveAndCheck("telegram_client", { bot_token: "t" }, "u", true)).rejects.toThrow("webhook");
  expect(m.save.mock.lastCall![1]).toMatchObject({ enabled: false, testOk: false });
});

it("the browser gets hints, never keys", async () => {
  m.current = stored;
  const view = await viewIntegration("monobank");
  expect(view.secretHints).toEqual({ token: "••••9999" });
  expect(JSON.stringify(view)).not.toContain("stored-token");
});
