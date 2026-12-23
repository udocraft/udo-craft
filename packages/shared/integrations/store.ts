import { INTEGRATIONS, type IntegrationProvider } from "./catalog";

/** The part of a Supabase service-role client this folder uses. Server only. */
export interface Db {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from(table: string): any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rpc(fn: string, args?: object): any;
}

export interface Integration {
  provider: IntegrationProvider;
  source: "db" | "env";
  enabled: boolean;
  secrets: Record<string, string>;
  config: Record<string, unknown>;
  testOk: boolean | null;
  testMessage: string | null;
  testedAt: string | null;
}

/** Server variables used until the keys are saved in the admin. Payments have none on purpose. */
const ENV: Partial<Record<IntegrationProvider, { secrets: Record<string, string>; config?: Record<string, string> }>> = {
  keycrm: { secrets: { api_key: "KEYCRM_API_KEY" } },
  nova_poshta: { secrets: { api_key: "NOVA_POSHTA_API_KEY" } },
  telegram_client: {
    secrets: { bot_token: "TELEGRAM_BOT_TOKEN", webhook_secret: "TELEGRAM_WEBHOOK_SECRET" },
    config: { username: "TELEGRAM_BOT_USERNAME" },
  },
  telegram_team: {
    secrets: { bot_token: "TELEGRAM_TEAM_BOT_TOKEN", webhook_secret: "TELEGRAM_TEAM_WEBHOOK_SECRET" },
    config: { username: "TELEGRAM_TEAM_BOT_USERNAME", chat_id: "TELEGRAM_TEAM_CHAT_ID" },
  },
  instagram: {
    secrets: { access_token: "INSTAGRAM_ACCESS_TOKEN", app_secret: "INSTAGRAM_APP_SECRET", verify_token: "INSTAGRAM_VERIFY_TOKEN" },
  },
};

const readEnv = (names: Record<string, string> = {}) =>
  Object.fromEntries(
    Object.entries(names)
      .map(([key, name]) => [key, process.env[name]?.trim() ?? ""] as const)
      .filter(([, value]) => value),
  );

function fromEnv(provider: IntegrationProvider): Integration | null {
  const names = ENV[provider];
  if (!names) return null;
  const secrets = readEnv(names.secrets);
  const config = readEnv(names.config);
  const complete = INTEGRATIONS[provider].fields.every((f) => f.optional || secrets[f.key] || config[f.key]);
  if (!complete) return null;
  return { provider, source: "env", enabled: true, secrets, config, testOk: null, testMessage: null, testedAt: null };
}

const CACHE_MS = 15_000;
let cache: { at: number; rows: Map<IntegrationProvider, Integration> } | null = null;

export function clearIntegrationCache() {
  cache = null;
}

/** The database does not have the function yet: the migration has not been applied. */
const isMissing = (error: { code?: string }) => error.code === "PGRST202" || error.code === "42883";

async function loadRows(db: Db): Promise<Map<IntegrationProvider, Integration>> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.rows;
  const { data, error } = await db.rpc("integrations_load");
  if (error && !isMissing(error)) throw new Error(`Integrations not loaded: ${error.message}`);
  const rows = new Map<IntegrationProvider, Integration>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const row of (data ?? []) as any[]) {
    rows.set(row.provider, {
      provider: row.provider, source: "db", enabled: row.enabled, secrets: row.secrets ?? {}, config: row.config ?? {},
      testOk: row.test_ok, testMessage: row.test_message, testedAt: row.tested_at,
    });
  }
  cache = { at: Date.now(), rows };
  return rows;
}

/** Saved keys, else server variables, else null. Includes integrations that are switched off. */
export async function getIntegration(db: Db, provider: IntegrationProvider): Promise<Integration | null> {
  return (await loadRows(db)).get(provider) ?? fromEnv(provider);
}

/** Only when it is switched on. Use this everywhere except the settings page. */
export async function liveIntegration(db: Db, provider: IntegrationProvider): Promise<Integration | null> {
  const integration = await getIntegration(db, provider);
  return integration?.enabled ? integration : null;
}

export async function saveIntegration(
  db: Db,
  input: {
    provider: IntegrationProvider;
    /** The complete set. Leave out to keep the stored keys. */
    secrets?: Record<string, string>;
    config: Record<string, unknown>;
    enabled: boolean;
    testOk: boolean | null;
    testMessage: string | null;
    userId?: string;
  },
): Promise<void> {
  const { error } = await db.rpc("integration_save", {
    p_provider: input.provider,
    p_secrets: input.secrets ?? null,
    p_config: input.config,
    p_enabled: input.enabled,
    p_test_ok: input.testOk,
    p_test_message: input.testMessage,
    p_user: input.userId ?? null,
  });
  clearIntegrationCache();
  if (error) throw new Error(`Integration not saved: ${error.message}`);
}

export async function deleteIntegration(db: Db, provider: IntegrationProvider): Promise<void> {
  const { error } = await db.rpc("integration_delete", { p_provider: provider });
  clearIntegrationCache();
  if (error) throw new Error(`Integration not deleted: ${error.message}`);
}

/** Changes settings only. Keys, the switch and the test result stay as they are. */
export async function updateIntegrationConfig(db: Db, integration: Integration, patch: Record<string, unknown>): Promise<void> {
  const config = { ...integration.config, ...patch };
  if (integration.source === "env") {
    // From now on this integration is managed in the admin.
    return saveIntegration(db, { ...integration, config, testOk: true, testMessage: null });
  }
  const { error } = await db.from("integrations").update({ config, updated_at: new Date().toISOString() }).eq("provider", integration.provider);
  clearIntegrationCache();
  if (error) throw new Error(`Integration not saved: ${error.message}`);
}
