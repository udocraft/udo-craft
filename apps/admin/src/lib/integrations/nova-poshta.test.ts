import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createWaybill, waybillLabel, type WaybillInput } from "./nova-poshta";

const place = (ref: string) => ({ ref, label: ref });
const sender = { ref: "S", name: "Sender", contact_ref: "SC", phone: "380500000000" };
const input: WaybillInput = {
  recipient: { lastName: "Тестова", firstName: "Олена", phone: "380501112233" },
  city: place("RC"), warehouse: place("RW"), weightKg: 1.5, seats: 2, costUah: 1250, description: "Одяг", payer: "Recipient",
};
const reply = (...bodies: object[]) => {
  const fetchMock = vi.fn();
  for (const body of bodies) fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body)));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};
// Already 24 December in Kyiv.
beforeEach(() => { vi.useFakeTimers({ now: new Date("2026-12-23T22:30:00Z") }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it("creates the recipient, then the waybill with today's date in Kyiv", async () => {
  const calls = reply(
    { success: true, data: [{ Ref: "R", ContactPerson: { data: [{ Ref: "RCP" }] } }] },
    { success: true, data: [{ Ref: "D", IntDocNumber: "2045", CostOnSite: "90", EstimatedDeliveryDate: "25.12.2026" }] },
  );
  const waybill = await createWaybill("key", sender, { city: place("SCity"), warehouse: place("SW") }, input);
  expect(waybill).toMatchObject({ ref: "D", number: "2045", cost_uah: "90", recipient: "Тестова Олена" });
  expect(JSON.parse(calls.mock.calls[1][1].body).methodProperties).toMatchObject({
    DateTime: "24.12.2026", CitySender: "SCity", Sender: "S", SenderAddress: "SW", ContactSender: "SC",
    CityRecipient: "RC", Recipient: "R", RecipientAddress: "RW", ContactRecipient: "RCP", Weight: "1.5", SeatsAmount: "2", Cost: "1250",
  });
});

it("shows Nova Poshta's reason", async () => {
  reply({ success: false, errors: ["Phone is invalid"] });
  await expect(createWaybill("key", sender, { city: place("c"), warehouse: place("w") }, input)).rejects.toThrow("Phone is invalid");
});

it("a failed label download does not reveal the key", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => { throw new Error(`failed ${url}`); }));
  await expect(waybillLabel("secret-key", "D")).rejects.toThrow(/^(?!.*secret-key)/);
});
