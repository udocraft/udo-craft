import { ProviderError, requestJson } from "@udo/shared/integrations";
import { mapNpResponse, npRequestBody, type NpOption, type NpQuery } from "@udo/shared/integrations/nova-poshta";

const API = "https://api.novaposhta.ua/v2.0/json/";
const NAME = "Нова пошта";

type Row = Record<string, unknown>;
const text = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value) : "");

async function post(body: object): Promise<{ success?: boolean; data?: unknown; errors?: unknown }> {
  const { body: json } = await requestJson(NAME, API, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  return (json ?? {}) as { success?: boolean };
}

async function call(apiKey: string, modelName: string, calledMethod: string, methodProperties: object): Promise<Row[]> {
  const json = await post({ apiKey, modelName, calledMethod, methodProperties });
  if (!json.success) {
    const errors = Array.isArray(json.errors) ? json.errors.map(text).filter(Boolean).join("; ") : "";
    throw new ProviderError(`${NAME}: ${/api key/i.test(errors) ? "API ключ недійсний" : errors || "невідома помилка"}`);
  }
  return Array.isArray(json.data) ? (json.data as Row[]) : [];
}

export async function searchNovaPoshta(apiKey: string, query: NpQuery): Promise<NpOption[]> {
  return mapNpResponse(query, await post(npRequestBody(query, apiKey)));
}

export interface NovaPoshtaSender {
  ref: string;
  name: string;
  contact_ref: string;
  phone: string;
}

/** The sender and its contact person belong to the API key, so nobody has to look up their ids. */
export async function loadSender(apiKey: string): Promise<NovaPoshtaSender> {
  const [sender] = await call(apiKey, "Counterparty", "getCounterparties", { CounterpartyProperty: "Sender", Page: "1" });
  if (!sender?.Ref) throw new ProviderError(`${NAME}: у кабінеті немає відправника`);
  const [contact] = await call(apiKey, "Counterparty", "getCounterpartyContactPersons", { Ref: sender.Ref, Page: "1" });
  if (!contact?.Ref) throw new ProviderError(`${NAME}: у відправника немає контактної особи`);
  return {
    ref: text(sender.Ref),
    name: [text(sender.Description), text(contact.Description)].filter(Boolean).join(", "),
    contact_ref: text(contact.Ref),
    phone: text(contact.Phones),
  };
}

export interface WaybillInput {
  recipient: { lastName: string; firstName: string; middleName?: string; phone: string };
  city: NpOption;
  warehouse: NpOption;
  weightKg: number;
  seats: number;
  costUah: number;
  description: string;
  payer: "Sender" | "Recipient";
}

export interface Waybill {
  ref: string;
  number: string;
  cost_uah: string;
  delivery_date: string;
  recipient: string;
  destination: string;
  created_at: string;
}

const kyivDate = (date: Date) => {
  const part = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Kyiv", day: "2-digit", month: "2-digit", year: "numeric" })
      .formatToParts(date).map((p) => [p.type, p.value]),
  );
  return `${part.day}.${part.month}.${part.year}`;
};

export async function createWaybill(
  apiKey: string, sender: NovaPoshtaSender, from: { city: NpOption; warehouse: NpOption }, input: WaybillInput,
): Promise<Waybill> {
  const { recipient } = input;
  const [person] = await call(apiKey, "Counterparty", "save", {
    FirstName: recipient.firstName, MiddleName: recipient.middleName ?? "", LastName: recipient.lastName, Phone: recipient.phone, Email: "",
    CounterpartyType: "PrivatePerson", CounterpartyProperty: "Recipient",
  });
  const contactRef = (person?.ContactPerson as { data?: Row[] } | undefined)?.data?.[0]?.Ref;
  if (!person?.Ref || !contactRef) throw new ProviderError(`${NAME}: отримувача не створено`);

  const [document] = await call(apiKey, "InternetDocument", "save", {
    PayerType: input.payer, PaymentMethod: "Cash", CargoType: "Cargo", ServiceType: "WarehouseWarehouse",
    DateTime: kyivDate(new Date()), Weight: String(input.weightKg), SeatsAmount: String(input.seats),
    Description: input.description, Cost: String(input.costUah),
    CitySender: from.city.ref, Sender: sender.ref, SenderAddress: from.warehouse.ref, ContactSender: sender.contact_ref, SendersPhone: sender.phone,
    CityRecipient: input.city.ref, Recipient: person.Ref, RecipientAddress: input.warehouse.ref, ContactRecipient: contactRef, RecipientsPhone: recipient.phone,
  });
  if (!document?.Ref || !document.IntDocNumber) throw new ProviderError(`${NAME}: ТТН не створено`);
  return {
    ref: text(document.Ref),
    number: text(document.IntDocNumber),
    cost_uah: text(document.CostOnSite),
    delivery_date: text(document.EstimatedDeliveryDate),
    recipient: [recipient.lastName, recipient.firstName, recipient.middleName].filter(Boolean).join(" "),
    destination: `${input.city.label}, ${input.warehouse.label}`,
    created_at: new Date().toISOString(),
  };
}

export async function deleteWaybill(apiKey: string, ref: string): Promise<void> {
  await call(apiKey, "InternetDocument", "delete", { DocumentRefs: ref });
}

/** The label's address contains the API key, so the server downloads it. */
export async function waybillLabel(apiKey: string, ref: string): Promise<ArrayBuffer> {
  const url = `https://my.novaposhta.ua/orders/printMarking100x100/orders[]/${encodeURIComponent(ref)}/type/pdf/apiKey/${encodeURIComponent(apiKey)}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (res.ok && res.headers.get("content-type")?.includes("pdf")) return await res.arrayBuffer();
  } catch { /* The error text would contain the key. */ }
  throw new ProviderError(`${NAME}: наклейку не отримано`);
}
