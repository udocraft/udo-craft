/** What each integration needs. Safe for the browser: no keys, no server code. */

export const INTEGRATION_PROVIDERS = [
  "monobank", "portmone", "keycrm", "nova_poshta", "telegram_client", "telegram_team", "instagram",
] as const;
export type IntegrationProvider = (typeof INTEGRATION_PROVIDERS)[number];

export const PAYMENT_PROVIDERS = ["monobank", "portmone"] as const;
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number];

export interface IntegrationField {
  key: string;
  label: string;
  hint?: string;
  /** Secrets are encrypted and never sent back to the browser. */
  secret?: boolean;
  optional?: boolean;
}

export interface IntegrationDefinition {
  title: string;
  description: string;
  fields: IntegrationField[];
}

export const INTEGRATIONS: Record<IntegrationProvider, IntegrationDefinition> = {
  monobank: {
    title: "monobank еквайринг",
    description: "Оплата карткою, Apple Pay і Google Pay. Фіскальні чеки видає ПРРО, підключене в кабінеті monobank.",
    fields: [
      { key: "token", label: "Токен", secret: true, hint: "web.monobank.ua → Інтернет-еквайринг. Для перевірки без реальних грошей: api.monobank.ua" },
    ],
  },
  portmone: {
    title: "Portmone",
    description: "Оплата карткою, Google Pay і гаманцем Portmone. Дані видає менеджер Portmone.",
    fields: [
      { key: "payee_id", label: "Payee ID" },
      { key: "login", label: "Логін" },
      { key: "password", label: "Пароль", secret: true },
      { key: "sign_key", label: "Ключ підпису", secret: true, hint: "Key для створення signature" },
    ],
  },
  keycrm: {
    title: "KeyCRM",
    description: "Імпорт замовлень із KeyCRM.",
    fields: [{ key: "api_key", label: "API ключ", secret: true, hint: "KeyCRM → Налаштування → Загальні → API" }],
  },
  nova_poshta: {
    title: "Нова пошта",
    description: "Пошук відділень і створення ТТН із замовлення.",
    fields: [{ key: "api_key", label: "API ключ", secret: true, hint: "Кабінет Нової пошти → Налаштування → Безпека" }],
  },
  telegram_client: {
    title: "Telegram-бот для клієнтів",
    description: "Клієнти пишуть менеджеру та стежать за замовленням.",
    fields: [{ key: "bot_token", label: "Токен бота", secret: true, hint: "@BotFather → /mybots → API Token" }],
  },
  telegram_team: {
    title: "Telegram-бот команди",
    description: "Повідомлення клієнтів у групі команди та відповіді з неї.",
    fields: [
      { key: "bot_token", label: "Токен бота", secret: true, hint: "Окремий бот. У @BotFather вимкніть Group Privacy" },
      { key: "chat_id", label: "ID групи", optional: true, hint: "Увімкніть бота, надішліть у групі /id і вставте відповідь сюди" },
    ],
  },
  instagram: {
    title: "Instagram",
    description: "Повідомлення Instagram у розділі «Повідомлення».",
    fields: [
      { key: "access_token", label: "Access token", secret: true, hint: "developers.facebook.com → ваш застосунок → Instagram → Generate token" },
      { key: "app_secret", label: "Instagram app secret", secret: true },
    ],
  },
};

export const isIntegrationProvider = (value: string): value is IntegrationProvider =>
  (INTEGRATION_PROVIDERS as readonly string[]).includes(value);

export const isPaymentProvider = (value: string): value is PaymentProvider =>
  (PAYMENT_PROVIDERS as readonly string[]).includes(value);

/** What the admin page receives. Secrets are only a hint such as "••••a1b2". */
export interface IntegrationView {
  provider: IntegrationProvider;
  enabled: boolean;
  /** "env": still configured through server variables, "db": saved here, null: nothing yet. */
  source: "db" | "env" | null;
  secretHints: Record<string, string>;
  config: Record<string, unknown>;
  testOk: boolean | null;
  testMessage: string | null;
  testedAt: string | null;
  /** Addresses to paste on the provider's side. */
  copy: { label: string; value: string }[];
}
