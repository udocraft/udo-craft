import { createServiceClient } from '@/lib/supabase/server';

/**
 * Token of the client bot from the admin's integrations, else TELEGRAM_BOT_TOKEN.
 * Same rule as packages/shared/integrations, which this app does not depend on.
 */
export async function getBotToken(): Promise<string | null> {
  const { data, error } = await createServiceClient().rpc('integrations_load');
  const missing = error?.code === 'PGRST202' || error?.code === '42883';
  if (error && !missing) throw new Error(`Integrations not loaded: ${error.message}`);
  const saved = (data as { provider: string; enabled: boolean; secrets: { bot_token?: string } }[] | null)?.find(
    (row) => row.provider === 'telegram_client',
  );
  if (saved) return saved.enabled ? saved.secrets.bot_token ?? null : null;
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || null;
}
