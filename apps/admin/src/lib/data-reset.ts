/** What an administrator can erase in Settings → System, in words staff use. Shared by the page and the API. */

/** Typed by the administrator to confirm. */
export const RESET_PHRASE = "видалити дані";

export const RESET_GROUPS = [
  {
    key: "orders",
    label: "Замовлення і чати",
    description: "Усі замовлення з товарами, повідомлення з усіх каналів і спільні макети. Залишаться записи про оплати й порожні діалоги з іменами клієнтів.",
    tables: ["customizer_share_comments", "customizer_shares", "messages", "order_items", "leads"],
    requires: [],
  },
  {
    key: "erp",
    label: "Склад і виробництво",
    description: "Матеріали, залишки, постачальники, накладні, виробництво, акти, SKU та рецептури.",
    tables: [
      "erp_stock_movements", "erp_stock_transfer_lines", "erp_stock_transfers", "erp_finished_goods", "erp_processing_acts",
      "erp_production_order_lines", "erp_production_orders", "product_variant_recipe_lines", "product_variant_skus",
      "product_recipe_lines", "erp_goods_receipt_lines", "erp_goods_receipts", "erp_materials", "erp_material_types",
      "erp_suppliers", "erp_warehouses",
    ],
    requires: [],
  },
  {
    key: "catalog",
    label: "Каталог і ціни друку",
    description: "Товари, категорії, кольори, розмірні сітки, принти та ціни друку. Магазин стане порожнім. Зникнуть також SKU, рецептури й готова продукція цих товарів.",
    tables: [
      "product_color_variants", "print_zones", "print_type_pricing", "print_areas", "size_charts",
      "products", "categories", "materials", "print_presets",
    ],
    // The database does not delete a product that is in an order.
    requires: ["orders"],
  },
  {
    key: "cms",
    label: "Тексти сайту",
    description: "Сторінки й блоки, змінені в розділі «Контент».",
    tables: ["cms_content"],
    requires: [],
  },
  {
    key: "analytics",
    label: "Статистика відвідувань",
    description: "Перегляди сторінок і дії відвідувачів.",
    tables: ["site_events"],
    requires: [],
  },
  {
    key: "ai",
    label: "Лічильники AI",
    description: "Скільки AI-запитів уже використано. Ліміти почнуться з нуля.",
    tables: ["user_ai_quota"],
    requires: [],
  },
] as const satisfies readonly { key: string; label: string; description: string; tables: readonly string[]; requires: readonly string[] }[];

export type ResetGroupKey = (typeof RESET_GROUPS)[number]["key"];

/** The chosen groups plus those that have to go with them, in the order they can be deleted; null when the choice is empty or unknown. */
export function resolveResetGroups(chosen: unknown): (typeof RESET_GROUPS)[number][] | null {
  if (!Array.isArray(chosen) || chosen.length === 0) return null;
  const keys = new Set<unknown>(chosen);
  if ([...keys].some((key) => !RESET_GROUPS.some((g) => g.key === key))) return null;
  for (const group of RESET_GROUPS) if (keys.has(group.key)) group.requires.forEach((key) => keys.add(key));
  return RESET_GROUPS.filter((g) => keys.has(g.key));
}

export const isResetPhrase = (value: unknown) =>
  typeof value === "string" && value.trim().toLowerCase().replace(/\s+/g, " ") === RESET_PHRASE;
