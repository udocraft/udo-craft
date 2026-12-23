import {
  deleteIntegration, getIntegration, INTEGRATION_PROVIDERS, INTEGRATIONS, ProviderError, saveIntegration, updateIntegrationConfig,
  type Integration, type IntegrationProvider, type IntegrationView,
} from "@udo/shared/integrations";
import { createServiceClient } from "@/lib/supabase/service";
import { checkKeys, connect, disconnect } from "./check";

/** Shown to the admin as is. */
export class IntegrationError extends Error {}

// Long keys show their last four characters, so two keys can be told apart. Short ones, such as passwords, show nothing.
const hint = (secret: string) => `••••${secret.length >= 20 ? secret.slice(-4) : ""}`;

function toView(provider: IntegrationProvider, integration: Integration | null): IntegrationView {
  const secretHints: Record<string, string> = {};
  for (const field of INTEGRATIONS[provider].fields) {
    const secret = integration?.secrets[field.key];
    if (field.secret && secret) secretHints[field.key] = hint(secret);
  }
  const copy: IntegrationView["copy"] = [];
  if (provider === "instagram" && integration?.secrets.verify_token) {
    copy.push(
      { label: "Callback URL", value: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/api/instagram/webhook` },
      { label: "Verify token", value: integration.secrets.verify_token },
    );
  }
  // On Telegram Serverless this secret is entered there by hand (serverless/telegram/README.md).
  if (process.env.TELEGRAM_SERVERLESS === "true" && provider.startsWith("telegram") && integration?.secrets.webhook_secret) {
    copy.push({ label: "INBOX_SECRET", value: integration.secrets.webhook_secret });
  }
  if (provider === "portmone") {
    const site = (process.env.NEXT_PUBLIC_CLIENT_URL ?? "https://u-do-craft.store").replace(/\/$/, "");
    copy.push({ label: "Адреса сповіщень (JSON)", value: `${site}/api/payments/webhook` });
  }
  return {
    provider, secretHints, copy,
    enabled: integration?.enabled ?? false,
    source: integration?.source ?? null,
    config: integration?.config ?? {},
    testOk: integration?.testOk ?? null,
    testMessage: integration?.testMessage ?? null,
    testedAt: integration?.testedAt ?? null,
  };
}

export async function viewIntegration(provider: IntegrationProvider): Promise<IntegrationView> {
  return toView(provider, await getIntegration(createServiceClient(), provider));
}

export const viewIntegrations = () => Promise.all(INTEGRATION_PROVIDERS.map(viewIntegration));

/** Entered values on top of the stored ones. An empty secret means "keep the stored one". */
export function mergeKeys(provider: IntegrationProvider, current: Integration | null, values: Record<string, string>) {
  const secrets = { ...(current?.secrets ?? {}) };
  const config = { ...(current?.config ?? {}) };
  for (const field of INTEGRATIONS[provider].fields) {
    const value = values[field.key]?.trim();
    if (value === undefined) continue;
    if (field.secret) { if (value) secrets[field.key] = value; }
    else config[field.key] = value;
  }
  const missing = INTEGRATIONS[provider].fields.filter((f) => !f.optional && !(f.secret ? secrets[f.key] : config[f.key]));
  if (missing.length) throw new IntegrationError(`Заповніть: ${missing.map((f) => f.label).join(", ")}`);
  return { secrets, config };
}

/**
 * Checks the keys, then stores them. Keys that do not work never replace the ones that are live,
 * and nothing goes live without a passed check.
 */
export async function saveAndCheck(
  provider: IntegrationProvider, values: Record<string, string>, userId: string, enable?: boolean,
): Promise<void> {
  const db = createServiceClient();
  const current = await getIntegration(db, provider);
  const { secrets, config } = mergeKeys(provider, current, values);
  const wantLive = enable ?? current?.enabled ?? false;

  let checked;
  try {
    checked = await checkKeys(provider, { secrets, config });
  } catch (err) {
    if (!(err instanceof ProviderError)) throw err;
    if (current?.enabled) throw new IntegrationError(`${err.message}. Працюють попередні ключі`);
    await saveIntegration(db, { provider, secrets, config, enabled: false, testOk: false, testMessage: err.message, userId });
    return;
  }

  const next = {
    provider, userId, testOk: true, testMessage: checked.message,
    secrets: { ...secrets, ...checked.secrets }, config: { ...config, ...checked.config },
  };
  await saveIntegration(db, { ...next, enabled: wantLive });
  if (!wantLive) return;
  try {
    // After saving: the provider may call us back at once, and that call needs the stored secret.
    await connect(next);
  } catch (err) {
    if (!(err instanceof ProviderError)) throw err;
    await saveIntegration(db, { ...next, enabled: false, testOk: false, testMessage: err.message });
    throw new IntegrationError(err.message);
  }
}

export async function switchOff(provider: IntegrationProvider, userId: string): Promise<void> {
  const db = createServiceClient();
  const current = await getIntegration(db, provider);
  if (!current) return;
  await saveIntegration(db, { ...current, enabled: false, userId });
  await disconnect(current);
}

export async function removeKeys(provider: IntegrationProvider): Promise<void> {
  const db = createServiceClient();
  const current = await getIntegration(db, provider);
  if (current?.enabled) throw new IntegrationError("Спочатку вимкніть інтеграцію");
  await deleteIntegration(db, provider);
}

export async function changeSettings(provider: IntegrationProvider, patch: Record<string, unknown>): Promise<void> {
  const db = createServiceClient();
  const current = await getIntegration(db, provider);
  if (!current) throw new IntegrationError("Спочатку додайте ключі");
  await updateIntegrationConfig(db, current, patch);
}
