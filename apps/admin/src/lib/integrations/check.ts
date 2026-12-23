import { randomBytes } from "node:crypto";
import { getIntegration, ProviderError, requestJson, testMonobank, testPortmone, type Integration, type IntegrationProvider } from "@udo/shared/integrations";
import { instagramAccount, subscribeInstagram } from "@/lib/inbox/instagram-api";
import { telegram, type TelegramUser } from "@/lib/inbox/telegram-api";
import { createServiceClient } from "@/lib/supabase/service";
import { loadSender } from "./nova-poshta";

export interface Keys {
  secrets: Record<string, string>;
  config: Record<string, unknown>;
}

/** What a successful check learned: a message for staff, and keys and settings filled in for them. */
type Checked = { message: string } & Partial<Keys>;

const newSecret = () => randomBytes(24).toString("hex");

async function checkTelegram({ secrets, config }: Keys, provider: "telegram_client" | "telegram_team"): Promise<Checked> {
  const token = secrets.bot_token;
  const other = await getIntegration(createServiceClient(), provider === "telegram_client" ? "telegram_team" : "telegram_client");
  if (other?.secrets.bot_token === token) throw new ProviderError("Для клієнтів і команди потрібні два різні боти");
  const me = await telegram<TelegramUser & { can_read_all_group_messages?: boolean }>(token, "getMe", {});
  if (!me.ok || !me.result) throw new ProviderError(me.error_code === 401 || me.error_code === 404 ? "Telegram: токен недійсний" : `Telegram: ${me.description}`);
  const checked = {
    message: `Підключено: @${me.result.username}`,
    secrets: { webhook_secret: secrets.webhook_secret || newSecret() },
    config: { username: me.result.username },
  };
  if (provider === "telegram_client") return checked;

  if (!me.result.can_read_all_group_messages) throw new ProviderError("Вимкніть Group Privacy: @BotFather → /mybots → Bot Settings → Group Privacy → Turn off");
  if (!config.chat_id) return { ...checked, message: `${checked.message}. Увімкніть бота, додайте його в групу і надішліть там /id` };
  const [chat, member] = await Promise.all([
    telegram<{ title?: string; is_forum?: boolean }>(token, "getChat", { chat_id: config.chat_id }),
    telegram<{ status: string; can_manage_topics?: boolean }>(token, "getChatMember", { chat_id: config.chat_id, user_id: me.result.id }),
  ]);
  if (!chat.ok) throw new ProviderError("Бот не бачить цю групу. Додайте його в групу і перевірте ID");
  if (!chat.result?.is_forum) throw new ProviderError("Увімкніть «Теми» в налаштуваннях групи");
  if (!member.result?.can_manage_topics) throw new ProviderError("Зробіть бота адміністратором групи з правом керувати темами");
  return { ...checked, message: `${checked.message}, група «${chat.result.title}»` };
}

/** Asks the provider whether the keys work. Throws ProviderError with a text for staff. */
export async function checkKeys(provider: IntegrationProvider, keys: Keys): Promise<Checked> {
  const { secrets, config } = keys;
  switch (provider) {
    case "monobank":
      return { message: await testMonobank(secrets.token) };
    case "portmone":
      return {
        message: await testPortmone({
          payeeId: String(config.payee_id), login: String(config.login), password: secrets.password, signKey: secrets.sign_key,
        }),
      };
    case "keycrm": {
      const { status } = await requestJson("KeyCRM", "https://openapi.keycrm.app/v1/order?limit=1", {
        headers: { Authorization: `Bearer ${secrets.api_key}`, Accept: "application/json" },
      });
      if (status === 401 || status === 403) throw new ProviderError("KeyCRM: API ключ недійсний");
      if (status !== 200) throw new ProviderError(`KeyCRM: HTTP ${status}`);
      return { message: "Підключено" };
    }
    case "nova_poshta": {
      const sender = await loadSender(secrets.api_key);
      return { message: `Підключено: ${sender.name}`, config: { sender } };
    }
    case "telegram_client":
    case "telegram_team":
      return checkTelegram(keys, provider);
    case "instagram": {
      const account = await instagramAccount(secrets.access_token);
      if (!account.ok) throw new ProviderError(`Instagram: ${account.code === 190 ? "токен недійсний або застарів" : account.error}`);
      return {
        message: `Підключено: @${account.data.username}`,
        secrets: { verify_token: secrets.verify_token || newSecret() },
        config: { username: account.data.username },
      };
    }
  }
}

const CLIENT_COMMANDS = [
  { command: "order", description: "Мої замовлення" },
  { command: "catalog", description: "Каталог товарів" },
  { command: "contact", description: "Написати менеджеру" },
  { command: "menu", description: "Головне меню" },
];

// On Telegram Serverless the platform owns the webhook. Setting ours would switch the bots off there.
const onServerless = () => process.env.TELEGRAM_SERVERLESS === "true";

/** Tells the provider where to send messages. Runs after the keys are stored. Safe to repeat. */
export async function connect({ provider, secrets }: Pick<Integration, "provider" | "secrets">): Promise<void> {
  if (provider === "instagram") {
    const res = await subscribeInstagram(secrets.access_token);
    if (!res.ok) throw new ProviderError(`Instagram: ${res.error}`);
  }
  if ((provider !== "telegram_client" && provider !== "telegram_team") || onServerless()) return;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (!appUrl) throw new ProviderError("Не задано адресу адмінки (NEXT_PUBLIC_APP_URL)");
  const client = provider === "telegram_client";
  const set = await telegram(secrets.bot_token, "setWebhook", {
    url: `${appUrl}/api/telegram/${client ? "" : "team/"}webhook`,
    secret_token: secrets.webhook_secret,
    allowed_updates: client ? ["message", "callback_query"] : ["message"],
  });
  if (!set.ok) throw new ProviderError(`Telegram: ${set.description}`);
  if (client) await telegram(secrets.bot_token, "setMyCommands", { commands: CLIENT_COMMANDS });
}

/** Without this Telegram would keep sending messages to a bot that is switched off. */
export async function disconnect({ provider, secrets }: Pick<Integration, "provider" | "secrets">): Promise<void> {
  if ((provider === "telegram_client" || provider === "telegram_team") && !onServerless()) {
    await telegram(secrets.bot_token, "deleteWebhook", {});
  }
}
