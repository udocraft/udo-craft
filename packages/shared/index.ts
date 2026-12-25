import { z } from "zod";

// Constants
export const PX_TO_MM_RATIO = 0.5; // Example ratio

// Enums
export const PRINT_ZONE_SIDES = ["front", "back", "neck_inner", "sleeve_left", "sleeve_right"] as const;
// Sides are free-form strings in the DB (text); the list above is the well-known set.
export const PrintZoneSideEnum = z.string().min(1);
export const LeadStatusEnum = z.enum(["draft", "new", "in_progress", "production", "completed", "archived"]);

export * from "./src/orders";
// Sizes x colours of one design, and undo/redo for layers: used by client and admin customisers.
export * from "./src/variantPick";
export { LayerHistory } from "./src/layerHistory";

// ── Product image model ─────────────────────────────────────────────────────

export const ProductImageSchema = z.object({
  key:             z.string(),                    // "front" | "back" | "lifestyle_1" | any string
  url:             z.string(),
  label:           z.string().default(""),        // human-readable, shown in admin
  is_customizable: z.boolean().default(false),    // true = canvas side, false = gallery only
  sort_order:      z.number().int().default(0),
});

export type ProductImage = z.infer<typeof ProductImageSchema>;

export interface ProductMarketingMeta {
  rating_avg?: number;
  rating_count?: number;
  delivery_min_days?: number;
  delivery_max_days?: number;
  min_order_qty?: number;
  promo_note?: string;
  delivery_note?: string;
  file_guidelines?: string;
  guide_url?: string;
  badges?: Array<string | ProductTrustBadge>;
  feature_groups?: Array<{
    title: string;
    icon?: string;
    items: Array<{ title: string; description?: string }>;
  }>;
}

export interface ProductTrustBadge {
  label: string;
  icon?: string;
}

export const DEFAULT_PRODUCT_FEATURE_GROUPS: NonNullable<ProductMarketingMeta["feature_groups"]> = [
  {
    title: "Кастомізація",
    icon: "layers",
    items: [
      { title: "DTG та DTFlex", description: "Перед, спина, рукави та внутрішня бірка" },
      { title: "Вишивка", description: "Груди, центр, рукав і брендовані деталі" },
    ],
  },
  {
    title: "Матеріал",
    icon: "shirt",
    items: [
      { title: "Зручна посадка", description: "Підходить для щоденного носіння команди" },
      { title: "Стабільна тканина", description: "Добре тримає форму після догляду" },
    ],
  },
  {
    title: "Сервіс",
    icon: "award",
    items: [
      { title: "Контроль макета", description: "Перевіряємо файли перед запуском" },
      { title: "Вироблено відповідально", description: "Планування тиражу, якості та відправки" },
    ],
  },
];

/** The storefront shows this badge with the product's own `min_order_qty`. */
export const MIN_ORDER_BADGE = "Від однієї речі";

export const DEFAULT_PRODUCT_BADGES: ProductTrustBadge[] = [
  { label: MIN_ORDER_BADGE, icon: "package-check" },
  { label: "Доставка по Україні", icon: "truck" },
  { label: "Контроль якості", icon: "shield" },
];

export const DEFAULT_PRODUCT_MARKETING_META: Required<
  Pick<ProductMarketingMeta, "rating_avg" | "rating_count" | "delivery_min_days" | "delivery_max_days" | "min_order_qty" | "promo_note" | "delivery_note" | "file_guidelines" | "guide_url" | "badges" | "feature_groups">
> = {
  rating_avg: 4.8,
  rating_count: 128,
  delivery_min_days: 7,
  delivery_max_days: 14,
  min_order_qty: 1,
  promo_note: "Більший тираж відкриває кращу ціну за одиницю.",
  delivery_note: "Виробництво займає 7-14 робочих днів після погодження макета. Доставка по Україні виконується зручним для вас перевізником.",
  file_guidelines: "- Приймаємо PNG, PDF, SVG або AI у високій якості.\n- Для друку бажаний прозорий фон і роздільна здатність від 300 dpi.\n- Перед запуском у виробництво менеджер перевіряє файл і погоджує макет.",
  guide_url: "/#contact",
  badges: DEFAULT_PRODUCT_BADGES,
  feature_groups: DEFAULT_PRODUCT_FEATURE_GROUPS,
};

export type NormalizedProductMarketingMeta = Omit<typeof DEFAULT_PRODUCT_MARKETING_META, "badges"> & {
  badges: ProductTrustBadge[];
};

export function normalizeProductMarketingMeta(meta?: ProductMarketingMeta): NormalizedProductMarketingMeta {
  return {
    rating_avg: meta?.rating_avg ?? DEFAULT_PRODUCT_MARKETING_META.rating_avg,
    rating_count: meta?.rating_count ?? DEFAULT_PRODUCT_MARKETING_META.rating_count,
    delivery_min_days: meta?.delivery_min_days ?? DEFAULT_PRODUCT_MARKETING_META.delivery_min_days,
    delivery_max_days: meta?.delivery_max_days ?? DEFAULT_PRODUCT_MARKETING_META.delivery_max_days,
    min_order_qty: meta?.min_order_qty ?? DEFAULT_PRODUCT_MARKETING_META.min_order_qty,
    promo_note: meta?.promo_note ?? DEFAULT_PRODUCT_MARKETING_META.promo_note,
    delivery_note: meta?.delivery_note ?? DEFAULT_PRODUCT_MARKETING_META.delivery_note,
    file_guidelines: meta?.file_guidelines ?? DEFAULT_PRODUCT_MARKETING_META.file_guidelines,
    guide_url: meta?.guide_url ?? DEFAULT_PRODUCT_MARKETING_META.guide_url,
    badges: normalizeProductTrustBadges(meta?.badges),
    feature_groups: meta?.feature_groups?.length ? meta.feature_groups : DEFAULT_PRODUCT_FEATURE_GROUPS,
  };
}

export function normalizeProductTrustBadges(badges?: ProductMarketingMeta["badges"]): ProductTrustBadge[] {
  if (!badges?.length) return DEFAULT_PRODUCT_BADGES;
  return badges
    .map((badge) => {
      if (typeof badge !== "string") return { label: badge.label.trim(), icon: badge.icon?.trim() || "badge-check" };
      const [label = "", icon = "badge-check"] = badge.split("|");
      return { label: label.trim(), icon: icon.trim() || "badge-check" };
    })
    .filter((badge) => badge.label);
}

export function parseMarketingLines(value: string) {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

export function parseProductTrustBadges(value: string): ProductTrustBadge[] {
  return parseMarketingLines(value).map((line) => {
    const [label = "", icon = "badge-check"] = line.split("|");
    return { label: label.trim(), icon: icon.trim() || "badge-check" };
  }).filter((badge) => badge.label);
}

export function serializeProductTrustBadges(badges: ProductMarketingMeta["badges"]) {
  return normalizeProductTrustBadges(badges).map((badge) => `${badge.label}${badge.icon ? `|${badge.icon}` : ""}`).join("\n");
}

export function serializeProductFeatureGroups(groups: NonNullable<ProductMarketingMeta["feature_groups"]>) {
  return groups
    .map((group) => `${group.title}|${group.icon || "sparkles"}\n${group.items.map((item) => `- ${item.title}${item.description ? `: ${item.description}` : ""}`).join("\n")}`)
    .join("\n\n");
}

export function parseProductFeatureGroups(value: string): NonNullable<ProductMarketingMeta["feature_groups"]> {
  return value
    .split(/\n{2,}/)
    .map((block) => {
      const lines = parseMarketingLines(block);
      const [titleRaw = "", iconRaw = "sparkles"] = (lines[0] || "").split("|");
      const items = lines.slice(1).map((line) => {
        const clean = line.replace(/^[-•]\s*/, "");
        const [title = "", ...rest] = clean.split(":");
        return { title: title.trim(), description: rest.join(":").trim() || undefined };
      }).filter((item) => item.title);
      return { title: titleRaw.trim(), icon: iconRaw.trim() || "sparkles", items };
    })
    .filter((group) => group.title && group.items.length);
}

// Image helpers live in product-images.ts (zod-free, so client bundles can import them alone).
export { getCustomizableImages, getAllImages, resolveProductImages } from "./product-images";

// Zod Schemas
export const ProductSchema = z.object({
  name_en: z.string().nullish(),
  description_en: z.string().nullish(),
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  description: z.string().default(""),
  base_price_cents: z.number().int(),
  discount_grid: z.array(z.object({ qty: z.number().int(), discount_pct: z.number() })).default([]).optional(),
  marketing_meta: z.record(z.string(), z.unknown()).default({}).optional(),
  images: z.record(z.string(), z.string()), // legacy — kept for backward compat
  product_images: z.array(ProductImageSchema).default([]), // new single source of truth
  px_to_mm_ratio: z.number(),
  collar_y_px: z.number().int(),
  is_active: z.boolean().default(true),
  is_customizable: z.boolean().default(false),
  /** Shown in the home page try-on section («Спробуй наші бестселери»). */
  is_bestseller: z.boolean().default(false).optional(),
  available_sizes: z.array(z.string()).default(["S", "M", "L", "XL"]),
});

export const PrintZoneSchema = z.object({
  id: z.string().uuid(),
  product_id: z.string().uuid(),
  side: PrintZoneSideEnum,
  x: z.number().int(),
  y: z.number().int(),
  width: z.number().int(),
  height: z.number().int(),
  allowed_print_types: z.array(z.string()).default(["dtf"]).optional(),
  label: z.string().nullable().optional(),
  sort_order: z.number().int().optional(),
  width_mm: z.number().nullable().optional(),
  height_mm: z.number().nullable().optional(),
  print_area_id: z.string().uuid().nullable().optional(),
});

export const LeadSchema = z.object({
  id: z.string().uuid(),
  status: LeadStatusEnum,
  customer_data: z.object({
    name: z.string(),
    email: z.string().email(),
    social_channel: z.string().url().optional(),
    phone: z.string().optional(),
    company: z.string().optional(),
    topic: z.string().optional(),
    source: z.string().optional(),
    source_details: z.string().optional(),
    delivery: z.string().optional(),
    delivery_details: z.string().optional(),
    deadline: z.string().optional(),
    comment: z.string().optional(),
  }),
  total_amount_cents: z.number().int(),
  visitor_id: z.string().optional().nullable(),
  session_id: z.string().optional().nullable(),
});

export const OrderItemSchema = z.object({
  id: z.string().uuid(),
  lead_id: z.string().uuid(),
  product_id: z.string().uuid(),
  size: z.string(),
  color: z.string(),
  quantity: z.number().int().min(1),
  custom_print_url: z.string().url().optional(),
  mockup_url: z.string().url().optional(),
  technical_metadata: z.object({
    offset_top_mm: z.number(),
    print_size_mm: z.tuple([z.number(), z.number()]), // [width, height]
  }).optional(),
  unit_price_cents: z.number().int().nonnegative().optional(),
  print_cost_cents: z.number().int().nonnegative().optional(),
});

// TypeScript Interfaces inferred from Zod schemas
export type Product = z.infer<typeof ProductSchema>;
export type PrintZone = z.infer<typeof PrintZoneSchema>;
export type Lead = z.infer<typeof LeadSchema>;
export type OrderItem = z.infer<typeof OrderItemSchema>;
export type LeadStatus = z.infer<typeof LeadStatusEnum>;
export type PrintZoneSide = z.infer<typeof PrintZoneSideEnum>;
/** Zones keyed by side. Backward compatible with the old `{ front?, back? }` shape. */
export type PrintZonesMap = Record<string, PrintZone | null | undefined>;

// ── Catalog hierarchy ───────────────────────────────────────────────────────

export const CategorySchema = z.object({
  name_en: z.string().nullish(),
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  sort_order: z.number().int().default(0),
  is_active: z.boolean().default(true),
  image_url: z.string().nullable().optional(),
});

export const MaterialSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  hex_code: z.string().default("#000000"),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().default(0),
});

export const ProductColorVariantSchema = z.object({
  id: z.string().uuid(),
  product_id: z.string().uuid(),
  material_id: z.string().uuid(),
  images: z.record(z.string(), z.string()),          // legacy — kept for backward compat
  variant_images: z.array(ProductImageSchema).default([]), // new single source of truth
  sort_order: z.number().int().default(0),
  is_active: z.boolean().default(true),
});

export type Category = z.infer<typeof CategorySchema>;
export type Material = z.infer<typeof MaterialSchema>;
export type ProductColorVariant = z.infer<typeof ProductColorVariantSchema>;

// ── ERP / inventory costing ─────────────────────────────────────────────────

export const ErpMaterialKindEnum = z.enum([
  "garment",
  "fabric",
  "print_supply",
  "hardware",
  "thread",
  "packaging",
  "service",
  "labor",
  "other",
]);

export const ErpMaterialSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  sku: z.string().nullable().optional(),
  type_id: z.string().uuid().nullable().optional(),
  kind: ErpMaterialKindEnum.default("other"),
  unit: z.string().default("шт."),
  unit_cost_cents: z.number().int().nonnegative().default(0),
  stock_quantity: z.number().default(0),
  reserved_quantity: z.number().default(0),
  reorder_point: z.number().default(0),
  supplier: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().default(0),
});

export const ErpMaterialTypeSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  kind: ErpMaterialKindEnum.default("other"),
  unit: z.string().default("шт."),
  color: z.string().default("#64748b"),
  sort_order: z.number().int().default(0),
  is_active: z.boolean().default(true),
});

export const ProductRecipeLineSchema = z.object({
  id: z.string().uuid(),
  product_id: z.string().uuid(),
  erp_material_id: z.string().uuid(),
  role: z.string().default("material"),
  quantity: z.number().positive(),
  waste_percent: z.number().min(0).default(0),
  production_step: z.string().nullable().optional(),
  sort_order: z.number().int().default(0),
});

export const ErpDocumentStatusEnum = z.enum(["draft", "posted", "cancelled"]);
export const ErpPaymentStatusEnum = z.enum(["unpaid", "partial", "paid", "refunded"]);

export const ErpSupplierSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  phone: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  tax_id: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
});

export const ErpWarehouseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  code: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().default(0),
});

export const ProductVariantSkuSchema = z.object({
  id: z.string().uuid(),
  product_id: z.string().uuid(),
  color_variant_id: z.string().uuid().nullable().optional(),
  color_name: z.string().nullable().optional(),
  size: z.string(),
  sku: z.string(),
  sewing_cost_cents: z.number().int().nonnegative().default(0),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().default(0),
});

export const ProductVariantRecipeLineSchema = z.object({
  id: z.string().uuid(),
  variant_sku_id: z.string().uuid(),
  erp_material_id: z.string().uuid(),
  role: z.string().default("material"),
  quantity: z.number().positive(),
  production_step: z.string().nullable().optional(),
  sort_order: z.number().int().default(0),
});

export const ErpGoodsReceiptLineSchema = z.object({
  id: z.string().uuid(),
  receipt_id: z.string().uuid(),
  erp_material_id: z.string().uuid(),
  unit: z.string().default("шт."),
  quantity: z.number().positive(),
  unit_cost_cents: z.number().int().nonnegative().default(0),
  total_cents: z.number().int().nonnegative().default(0),
  comment: z.string().nullable().optional(),
  sort_order: z.number().int().default(0),
});

export const ErpGoodsReceiptSchema = z.object({
  id: z.string().uuid(),
  document_no: z.string(),
  supplier_id: z.string().uuid().nullable().optional(),
  warehouse_id: z.string().uuid().nullable().optional(),
  status: ErpDocumentStatusEnum.default("draft"),
  comment: z.string().nullable().optional(),
  total_cents: z.number().int().nonnegative().default(0),
  posted_at: z.string().nullable().optional(),
});

export const ErpProductionOrderLineSchema = z.object({
  id: z.string().uuid(),
  production_order_id: z.string().uuid(),
  variant_sku_id: z.string().uuid().nullable().optional(),
  product_id: z.string().uuid().nullable().optional(),
  quantity: z.number().int().positive(),
  due_date: z.string().nullable().optional(),
  comment: z.string().nullable().optional(),
  material_requirements: z.array(z.record(z.string(), z.unknown())).default([]),
  sort_order: z.number().int().default(0),
});

export type ErpMaterialKind = z.infer<typeof ErpMaterialKindEnum>;
export type ErpMaterial = z.infer<typeof ErpMaterialSchema>;
export type ErpMaterialType = z.infer<typeof ErpMaterialTypeSchema>;
export type ProductRecipeLine = z.infer<typeof ProductRecipeLineSchema>;
export type ErpDocumentStatus = z.infer<typeof ErpDocumentStatusEnum>;
export type ErpPaymentStatus = z.infer<typeof ErpPaymentStatusEnum>;
export type ErpSupplier = z.infer<typeof ErpSupplierSchema>;
export type ErpWarehouse = z.infer<typeof ErpWarehouseSchema>;
export type ProductVariantSku = z.infer<typeof ProductVariantSkuSchema>;
export type ProductVariantRecipeLine = z.infer<typeof ProductVariantRecipeLineSchema>;
export type ErpGoodsReceipt = z.infer<typeof ErpGoodsReceiptSchema>;
export type ErpGoodsReceiptLine = z.infer<typeof ErpGoodsReceiptLineSchema>;
export type ErpProductionOrderLine = z.infer<typeof ErpProductionOrderLineSchema>;

// ── Print types & fonts ─────────────────────────────────────────────────────

// Shared print type constants and types — no fabric dependency, safe for SSR
export const PRINT_TYPES = [
  { id: "dtf",         label: "DTF",        color: "#6366f1", bg: "#eef2ff", desc: "Прямий друк" },
  { id: "embroidery",  label: "Вишивка",    color: "#ec4899", bg: "#fdf2f8", desc: "Машинна вишивка" },
  { id: "screen",      label: "Шовкодрук",  color: "#f59e0b", bg: "#fffbeb", desc: "Трафаретний друк" },
  { id: "sublimation", label: "Сублімація", color: "#06b6d4", bg: "#ecfeff", desc: "Термоперенос" },
  { id: "patch",       label: "Нашивка",    color: "#10b981", bg: "#ecfdf5", desc: "Тканинна нашивка" },
] as const;

/**
 * Print type code. The list lives in the `print_types` table (admin: Принти → Типи друку);
 * PRINT_TYPES above is only the built-in fallback, so this is a plain string.
 */
export type PrintTypeId = string;

export interface PrintTypeDef {
  id: string;
  label: string;
  color: string;
  bg?: string;
  desc?: string;
  label_en?: string;
  desc_en?: string;
  /** Sample photo. */
  image_url?: string | null;
}

/** Light background for a print type badge: explicit bg, else the colour at ~10% opacity. */
export function printTypeBg(t: Pick<PrintTypeDef, "color" | "bg">): string {
  if (t.bg) return t.bg;
  return /^#[0-9a-fA-F]{6}$/.test(t.color) ? `${t.color}1a` : "#f1f5f9";
}

/** Finds a print type by code; unknown codes (e.g. a deleted type on an old order) get a neutral badge. */
export function findPrintType(id: string, list: readonly PrintTypeDef[] = PRINT_TYPES): PrintTypeDef {
  return list.find((t) => t.id === id) ?? PRINT_TYPES.find((t) => t.id === id) ?? { id, label: id, color: "#64748b" };
}

/**
 * Google Fonts with full Cyrillic support — visually distinct families.
 */
export const TEXT_FONTS = [
  // ── Гротеск (Sans-serif) ──────────────────────────────────────────────
  { id: "Inter",             label: "Inter",             style: "sans-serif", category: "Гротеск"       },
  { id: "Montserrat",        label: "Montserrat",        style: "sans-serif", category: "Гротеск"       },
  { id: "Nunito",            label: "Nunito",            style: "sans-serif", category: "Гротеск"       },
  { id: "Arimo",             label: "Arimo",             style: "sans-serif", category: "Гротеск"       },
  { id: "Rubik",             label: "Rubik",             style: "sans-serif", category: "Гротеск"       },
  { id: "Didact Gothic",     label: "Didact Gothic",     style: "sans-serif", category: "Гротеск"       },
  // ── Конденсований ─────────────────────────────────────────────────────
  { id: "Oswald",            label: "Oswald",            style: "sans-serif", category: "Конденсований" },
  // ── Антиква (Serif) ───────────────────────────────────────────────────
  { id: "Playfair Display",  label: "Playfair Display",  style: "serif",      category: "Антиква"       },
  { id: "Cormorant Garamond",label: "Cormorant Garamond",style: "serif",      category: "Антиква"       },
  { id: "Alice",             label: "Alice",             style: "serif",      category: "Антиква"       },
  { id: "Tenor Sans",        label: "Tenor Sans",        style: "serif",      category: "Антиква"       },
  { id: "Yeseva One",        label: "Yeseva One",        style: "serif",      category: "Антиква"       },
  // ── Дисплейний ────────────────────────────────────────────────────────
  { id: "Unbounded",         label: "Unbounded",         style: "sans-serif", category: "Дисплейний"    },
  { id: "Dela Gothic One",   label: "Dela Gothic One",   style: "display",    category: "Дисплейний"    },
  { id: "Oi",                label: "Oi",                style: "display",    category: "Дисплейний"    },
  { id: "Climate Crisis",    label: "Climate Crisis",    style: "display",    category: "Дисплейний"    },
  // ── Декоративний ──────────────────────────────────────────────────────
  { id: "Comfortaa",         label: "Comfortaa",         style: "cursive",    category: "Декоративний"  },
  { id: "Amatic SC",         label: "Amatic SC",         style: "display",    category: "Декоративний"  },
  { id: "Rubik Glitch",      label: "Rubik Glitch",      style: "display",    category: "Декоративний"  },
  { id: "Rubik Spray Paint", label: "Rubik Spray Paint", style: "display",    category: "Декоративний"  },
  { id: "Pangolin",          label: "Pangolin",          style: "display",    category: "Декоративний"  },
  // ── Рукописний ────────────────────────────────────────────────────────
  { id: "Caveat",            label: "Caveat",            style: "cursive",    category: "Рукописний"    },
  { id: "Balsamiq Sans",     label: "Balsamiq Sans",     style: "cursive",    category: "Рукописний"    },
  { id: "Shantell Sans",     label: "Shantell Sans",     style: "cursive",    category: "Рукописний"    },
  { id: "Comforter",         label: "Comforter",         style: "cursive",    category: "Рукописний"    },
  { id: "Great Vibes",       label: "Great Vibes",       style: "cursive",    category: "Рукописний"    },
  { id: "Bad Script",        label: "Bad Script",        style: "cursive",    category: "Рукописний"    },
  // ── Технічний ─────────────────────────────────────────────────────────
  { id: "Jura",              label: "Jura",              style: "sans-serif", category: "Технічний"     },
  { id: "Press Start 2P",    label: "Press Start 2P",    style: "monospace",  category: "Технічний"     },
  { id: "Science Gothic",    label: "Science Gothic",    style: "sans-serif", category: "Технічний"     },
  { id: "Tiny5 Duo",         label: "Tiny5 Duo",         style: "display",    category: "Технічний"     },
] as const;

export type TextFontId = typeof TEXT_FONTS[number]["id"];

export interface PrintLayer {
  id: string;
  /** For image layers: the File object. For text layers: a synthetic File (empty placeholder). */
  file: File;
  /** For image layers: blob/uploaded URL. For text layers: empty string. */
  url: string;
  uploadedUrl?: string;
  type: PrintTypeId;
  side: string;
  sizeLabel?: string;
  sizeMinCm?: number;
  sizeMaxCm?: number;
  priceCents?: number;
  /** Canvas transform */
  transform?: { left: number; top: number; scaleX: number; scaleY: number; angle: number; flipX: boolean };
  /** Layer kind — absent means "image" (legacy compat) */
  kind?: "image" | "text" | "drawing";
  /** For SVG shape layers — fill color override */
  svgFillColor?: string;
  /** For SVG shape layers — stroke color override */
  svgStrokeColor?: string;
  // ── Existing text fields (unchanged) ──────────────────────────────────
  textContent?: string;
  textFont?: TextFontId;
  textColor?: string;
  textFontSize?: number;
  textAlign?: "left" | "center" | "right";
  /** Curve radius in degrees: 0 = straight, positive = arc up, negative = arc down */
  textCurve?: number;
  // ── New text fields ────────────────────────────────────────────────────
  textTransform?: "none" | "uppercase" | "lowercase" | "capitalize";
  /** Maps to Fabric.js charSpacing; range -10 to 100 */
  textLetterSpacing?: number;
  /** Maps to Fabric.js lineHeight; range 0.5 to 3.0 */
  textLineHeight?: number;
  /** Maps to Fabric.js fontWeight: "bold" | "normal" */
  textBold?: boolean;
  /** Maps to Fabric.js fontStyle: "italic" | "normal" */
  textItalic?: boolean;
  textOverflow?: "clip" | "auto";
  /** Maps to Fabric.js backgroundColor on Textbox */
  textBackgroundColor?: string;
  /** Maps to Fabric.js stroke on Textbox */
  textStrokeColor?: string;
  /** Maps to Fabric.js strokeWidth; range 0–20 */
  textStrokeWidth?: number;
  /** Maps to Fabric.js Textbox width (px) */
  textBoxWidth?: number;
  /** Maps to Fabric.js Textbox height (px) */
  textBoxHeight?: number;
  /** Layer opacity 0–1 */
  opacity?: number;
  /** Text combo parent grouping ID */
  comboId?: string;
  /** Whether this layer is a secondary child of a text combo (cost is 0) */
  isComboChild?: boolean;
}

// ── Shape presets ───────────────────────────────────────────────────────────

export const ELEMENT_PRESETS = [
  // Basic Shapes
  { id: "rect-01",      name: "Rectangle",     category: "Basic Shapes",   svgPath: "/shapes/basic/rect.svg",           tags: ["rectangle", "box", "square"] },
  { id: "circle-01",    name: "Circle",         category: "Basic Shapes",   svgPath: "/shapes/basic/circle.svg",         tags: ["circle", "round", "ellipse"] },
  { id: "triangle-01",  name: "Triangle",       category: "Basic Shapes",   svgPath: "/shapes/basic/triangle.svg",       tags: ["triangle", "arrow"] },
  // Polygons
  { id: "hex-01",       name: "Hexagon",        category: "Polygons",       svgPath: "/shapes/polygons/hexagon.svg",     tags: ["hexagon", "hex", "polygon"] },
  { id: "pent-01",      name: "Pentagon",       category: "Polygons",       svgPath: "/shapes/polygons/pentagon.svg",    tags: ["pentagon", "polygon"] },
  { id: "oct-01",       name: "Octagon",        category: "Polygons",       svgPath: "/shapes/polygons/octagon.svg",     tags: ["octagon", "polygon", "stop"] },
  // Stars
  { id: "star4-01",     name: "4-Point Star",   category: "Stars",          svgPath: "/shapes/stars/star4.svg",          tags: ["star", "sparkle"] },
  { id: "star5-01",     name: "5-Point Star",   category: "Stars",          svgPath: "/shapes/stars/star5.svg",          tags: ["star", "favorite"] },
  { id: "star6-01",     name: "6-Point Star",   category: "Stars",          svgPath: "/shapes/stars/star6.svg",          tags: ["star", "david"] },
  // Arrows
  { id: "arrow-r-01",   name: "Arrow Right",    category: "Arrows",         svgPath: "/shapes/arrows/arrow-right.svg",   tags: ["arrow", "direction", "right"] },
  { id: "arrow-l-01",   name: "Arrow Left",     category: "Arrows",         svgPath: "/shapes/arrows/arrow-left.svg",    tags: ["arrow", "direction", "left"] },
  { id: "arrow-dbl-01", name: "Double Arrow",   category: "Arrows",         svgPath: "/shapes/arrows/arrow-double.svg",  tags: ["arrow", "double", "both"] },
  // Speech Bubbles
  { id: "bubble-01",    name: "Speech Bubble",  category: "Speech Bubbles", svgPath: "/shapes/bubbles/bubble.svg",       tags: ["speech", "bubble", "chat", "talk"] },
  { id: "bubble-02",    name: "Thought Bubble", category: "Speech Bubbles", svgPath: "/shapes/bubbles/thought.svg",      tags: ["thought", "bubble", "cloud"] },
  // Clouds
  { id: "cloud-01",     name: "Cloud",          category: "Clouds",         svgPath: "/shapes/clouds/cloud.svg",         tags: ["cloud", "sky", "weather"] },
  { id: "cloud-02",     name: "Storm Cloud",    category: "Clouds",         svgPath: "/shapes/clouds/storm.svg",         tags: ["cloud", "storm", "rain"] },
  // Hearts
  { id: "heart-01",     name: "Heart",          category: "Hearts",         svgPath: "/shapes/hearts/heart.svg",         tags: ["heart", "love", "valentine"] },
  { id: "heart-02",     name: "Heart Outline",  category: "Hearts",         svgPath: "/shapes/hearts/heart-outline.svg", tags: ["heart", "love", "outline"] },
  // Banners
  { id: "banner-01",    name: "Ribbon Banner",  category: "Banners",        svgPath: "/shapes/banners/ribbon.svg",       tags: ["banner", "ribbon", "label"] },
  { id: "banner-02",    name: "Scroll Banner",  category: "Banners",        svgPath: "/shapes/banners/scroll.svg",       tags: ["banner", "scroll", "vintage"] },
  // Frames
  { id: "frame-01",     name: "Square Frame",   category: "Frames",         svgPath: "/shapes/frames/square.svg",        tags: ["frame", "border", "square"] },
  { id: "frame-02",     name: "Oval Frame",     category: "Frames",         svgPath: "/shapes/frames/oval.svg",          tags: ["frame", "oval", "border"] },
  // Decorative
  { id: "deco-01",      name: "Sunflower",      category: "Decorative",     svgPath: "/shapes/decorative/sunflower.svg", tags: ["sunflower", "flower", "ukraine"] },
  { id: "deco-02",      name: "Vyshyvanka",     category: "Decorative",     svgPath: "/shapes/decorative/vyshyvanka.svg",tags: ["vyshyvanka", "ukraine", "pattern", "embroidery"] },
] as const satisfies ReadonlyArray<{ id: string; name: string; category: string; svgPath: string; tags: string[] }>;

export type ElementPreset = typeof ELEMENT_PRESETS[number];

export const SHAPE_CATEGORIES = [
  "Basic Shapes",
  "Polygons",
  "Stars",
  "Arrows",
  "Speech Bubbles",
  "Clouds",
  "Hearts",
  "Banners",
  "Frames",
  "Decorative",
] as const;

export type ShapeCategory = typeof SHAPE_CATEGORIES[number];

// ── Font combo presets ──────────────────────────────────────────────────────

export const FONT_COMBO_PRESETS = [
  { id: "classic",   name: "Classic",   headingFont: "Playfair Display",  bodyFont: "Inter"              },
  { id: "modern",    name: "Modern",    headingFont: "Montserrat",        bodyFont: "Inter"              },
  { id: "editorial", name: "Editorial", headingFont: "Cormorant Garamond",bodyFont: "Nunito"             },
  { id: "bold",      name: "Bold",      headingFont: "Unbounded",         bodyFont: "Rubik"              },
  { id: "elegant",   name: "Elegant",   headingFont: "Alice",             bodyFont: "Cormorant Garamond" },
  { id: "playful",   name: "Playful",   headingFont: "Comfortaa",         bodyFont: "Caveat"             },
  { id: "condensed", name: "Condensed", headingFont: "Oswald",            bodyFont: "Nunito"             },
] as const satisfies ReadonlyArray<{ id: string; name: string; headingFont: TextFontId; bodyFont: TextFontId }>;

export type FontComboPreset = typeof FONT_COMBO_PRESETS[number];

// ── Text compositions ───────────────────────────────────────────────────────

export interface TextComposition {
  id: string;
  label: string;
  layers: Array<{
    textContent: string;
    textFont: TextFontId;
    textFontSize: number;
    textColor: string;
    textAlign: "left" | "center" | "right";
    textBold?: boolean;
    textItalic?: boolean;
    textCurve?: number;
    offsetY?: number;
  }>;
}

export const TEXT_COMPOSITIONS: TextComposition[] = [
  {
    id: "bold-single",
    label: "Жирний заголовок",
    layers: [{ textContent: "ВАША КОМАНДА", textFont: "Unbounded", textFontSize: 52, textColor: "#000000", textAlign: "center", textBold: true }],
  },
  {
    id: "elegant-heading",
    label: "Елегантний заголовок",
    layers: [{ textContent: "Ваш текст тут", textFont: "Playfair Display", textFontSize: 48, textColor: "#1a1a1a", textAlign: "center", textItalic: true }],
  },
  {
    id: "corporate-combo",
    label: "Корпоративний",
    layers: [
      { textContent: "НАЗВА КОМПАНІЇ", textFont: "Montserrat", textFontSize: 40, textColor: "#000000", textAlign: "center", textBold: true, offsetY: -30 },
      { textContent: "з 2005 року", textFont: "Inter", textFontSize: 22, textColor: "#666666", textAlign: "center", offsetY: 30 },
    ],
  },
  {
    id: "retro-display",
    label: "Ретро",
    layers: [{ textContent: "РЕТРО СТИЛЬ", textFont: "Dela Gothic One", textFontSize: 48, textColor: "#c0392b", textAlign: "center" }],
  },
  {
    id: "script-accent",
    label: "Рукописний акцент",
    layers: [{ textContent: "Ваш текст", textFont: "Great Vibes", textFontSize: 56, textColor: "#2c3e50", textAlign: "center" }],
  },
  {
    id: "curved-arc",
    label: "Дуга вгору",
    layers: [{ textContent: "ВАША КОМАНДА", textFont: "Montserrat", textFontSize: 36, textColor: "#000000", textAlign: "center", textBold: true, textCurve: 120 }],
  },
  {
    id: "curved-arc-down",
    label: "Дуга вниз",
    layers: [{ textContent: "ВАША КОМАНДА", textFont: "Montserrat", textFontSize: 36, textColor: "#000000", textAlign: "center", textBold: true, textCurve: -120 }],
  },
  {
    id: "playful-combo",
    label: "Ігровий",
    layers: [
      { textContent: "ГРАЙ", textFont: "Comfortaa", textFontSize: 52, textColor: "#8e44ad", textAlign: "center", offsetY: -25 },
      { textContent: "з нами", textFont: "Caveat", textFontSize: 28, textColor: "#2980b9", textAlign: "center", offsetY: 35 },
    ],
  },
  {
    id: "minimal-caps",
    label: "Мінімалістичний",
    layers: [{ textContent: "МІНІМАЛІЗМ", textFont: "Didact Gothic", textFontSize: 44, textColor: "#000000", textAlign: "center", textBold: false }],
  },
  {
    id: "handwritten-note",
    label: "Рукописна нотатка",
    layers: [
      { textContent: "Зроблено з", textFont: "Caveat", textFontSize: 32, textColor: "#555555", textAlign: "center", offsetY: -20 },
      { textContent: "❤ любов'ю", textFont: "Caveat", textFontSize: 44, textColor: "#e74c3c", textAlign: "center", offsetY: 25 },
    ],
  },
];

// ── Print presets ───────────────────────────────────────────────────────────

export const PrintPresetSchema = z.object({
  id:            z.string().uuid(),
  name:          z.string(),
  category:      z.string(),
  thumbnail_url: z.string().url(),
  file_url:      z.string().url(),
  tags:          z.array(z.string()).default([]),
  sort_order:    z.number().int().default(0),
  is_active:     z.boolean().default(true),
});

export type PrintPreset = z.infer<typeof PrintPresetSchema>;

// ── Sidebar tab IDs ─────────────────────────────────────────────────────────

export type SidebarTabId = "prints" | "draw" | "text" | "upload" | "layers" | "shapes";

// ── Order constants ─────────────────────────────────────────────────────────

export const PREDEFINED_TAGS = [
  { id: "paid_100",   label: "Оплачено 100%", color: "#16a34a", bg: "#dcfce7" },
  { id: "paid_50",    label: "Оплачено 50%",  color: "#d97706", bg: "#fef3c7" },
  { id: "urgent",     label: "Терміново",     color: "#dc2626", bg: "#fee2e2" },
  { id: "vip",        label: "VIP",           color: "#7c3aed", bg: "#ede9fe" },
  { id: "new_client", label: "Новий клієнт",  color: "#0284c7", bg: "#e0f2fe" },
] as const;

// ── Lead validation ─────────────────────────────────────────────────────────

export const CreateLeadSchema = z.object({
  status: LeadStatusEnum,
  customer_data: z.object({
    name: z.string().min(1),
    email: z.string().email(),
    social_channel: z.string().optional(),
    phone: z.string().min(1),
    website: z.string().optional(), // honeypot — should always be empty for real users
    company: z.string().optional(),
    topic: z.string().optional(),
    source: z.string().optional(),
  }),
  total_amount_cents: z.number().int().optional(),
  visitor_id: z.string().optional().nullable(),
  session_id: z.string().optional().nullable(),
});

export type CreateLead = z.infer<typeof CreateLeadSchema>;

// ── API request bodies (apps/client/src/app/api/**) ─────────────────────────
// Every POST body is parsed with one of these; a failed parse is a 400.

const urlString = z.string().max(2048);

export const LeadOrderItemSchema = z.object({
  product_id: z.string().min(1).max(100),
  quantity: z.number().int().min(1).max(100_000),
  size: z.union([z.string(), z.number()]).transform(String),
  color: z.union([z.string(), z.number()]).transform(String),
  custom_print_url: urlString.nullish(),
  mockup_url: urlString.nullish(),
  technical_metadata: z.record(z.unknown()).nullish(),
});

/**
 * Public POST /api/leads. Extra customer_data keys (edrpou, delivery...) are kept.
 * `status` and any amounts in the body are ignored: the server always creates a
 * `new` order and prices it from the catalogue.
 */
export const CreateLeadRequestSchema = CreateLeadSchema.extend({
  status: LeadStatusEnum.optional(),
  customer_data: CreateLeadSchema.shape.customer_data
    .passthrough()
    .extend({ attachments: z.array(urlString).max(20).optional() }),
  order_items: z.array(LeadOrderItemSchema).max(100).optional(),
  initial_message: z.string().max(5000).nullish(),
  /** Client-generated UUID, reused on retries of the same checkout (idempotency key). */
  client_request_id: z.string().uuid().optional(),
});
export type CreateLeadRequest = z.infer<typeof CreateLeadRequestSchema>;

/**
 * Admin POST /api/leads. Staff may record an order with only a social contact,
 * so email and phone are optional but at least one contact is required.
 */
export const AdminCreateLeadSchema = z.object({
  status: z.enum(["draft", "new"]).default("new"),
  customer_data: z
    .object({
      name: z.string().trim().min(1).max(200),
      email: z.string().trim().email().max(254).optional(),
      phone: z.string().trim().max(40).optional(),
      social_channel: z.string().trim().max(200).optional(),
    })
    .passthrough()
    .refine((c) => Boolean(c.email || c.phone || c.social_channel), {
      message: "At least one contact (email, phone or social) is required",
      path: ["email"],
    }),
  order_items: z
    .array(
      LeadOrderItemSchema.extend({
        unit_price_cents: z.number().nonnegative().optional(),
        print_cost_cents: z.number().nonnegative().optional(),
      }),
    )
    .max(200)
    .optional(),
  tags: z.array(z.string().max(64)).max(50).optional(),
  notes: z.string().max(10_000).optional(),
});
export type AdminCreateLead = z.infer<typeof AdminCreateLeadSchema>;

/** `files` parts of POST /api/upload and /api/cabinet/upload (multipart, not JSON). */
export const UploadFilesRequestSchema = z.array(z.instanceof(File)).max(10, "At most 10 files per request");

const emailField = z.string().trim().email("Invalid email").max(254);
const otpField = z.string().regex(/^\d{6}$/, "Invalid code");

/** POST /api/auth/check-email */
export const CheckEmailRequestSchema = z.object({ email: emailField });

/** POST /api/auth/send-otp. `otp` is only read for type "register". */
export const SendOtpRequestSchema = z.object({
  email: emailField,
  otp: otpField.optional(),
  name: z.string().max(100).optional(),
  type: z.enum(["register", "reset"]).optional(),
});

/** POST /api/auth/register: the emailed code plus the signed token from send-otp. */
export const RegisterRequestSchema = z.object({
  email: emailField,
  otp: otpField,
  token: z.string().min(20).max(2048),
  password: z.string().min(8, "Пароль має містити щонайменше 8 символів").max(128, "Пароль задовгий"),
  name: z.string().trim().max(100).optional(),
  company: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(40).optional(),
});

/** POST /api/auth/verify-otp */
export const VerifyOtpRequestSchema = z.object({
  email: emailField,
  otp: otpField,
  newPassword: z
    .string()
    .min(8, "Пароль має містити щонайменше 8 символів")
    .max(128, "Пароль задовгий"),
});

/** POST /api/auth/passkey/register/options */
export const PasskeyRegisterOptionsRequestSchema = z.object({
  email: emailField,
  name: z.string().trim().min(1, "Name is required").max(100),
});

/** POST /api/auth/passkey/{register,login}/verify. The WebAuthn response is checked by @simplewebauthn/server. */
export const PasskeyVerifyRequestSchema = z.object({
  response: z.object({ id: z.string().min(1).max(1024) }).passthrough(),
});

/** POST /api/auth/telegram: the Telegram Login widget payload. Extra fields are kept for the signature check. */
export const TelegramLoginRequestSchema = z
  .object({
    id: z.number().int().positive(),
    auth_date: z.number().int().positive(),
    hash: z.string().regex(/^[0-9a-f]{64}$/, "Invalid Telegram login"),
    first_name: z.string().max(256).optional(),
    last_name: z.string().max(256).optional(),
    username: z.string().max(64).optional(),
    photo_url: z.string().max(2048).optional(),
  })
  .passthrough();

/** POST /api/cabinet/messages */
export const CabinetMessageRequestSchema = z
  .object({
    lead_id: z.string().uuid(),
    body: z.string().max(5000).optional(),
    attachments: z.array(urlString).max(10).optional(),
  })
  .refine((m) => Boolean(m.body?.trim()) || Boolean(m.attachments?.length), {
    message: "body or attachments required",
    path: ["body"],
  });

/** POST /api/cabinet/telegram-link */
export const OrderTelegramLinkRequestSchema = z.object({ lead_id: z.string().uuid() });

const dataUrl = z.string().max(12_000_000).startsWith("data:").includes(",");

/** POST /api/ai/generate */
export const AiGenerateRequestSchema = z.object({
  prompt: z.string().min(1).max(4000),
  contextDescription: z.string().max(4000).optional().default(""),
  imageDataUrl: dataUrl,
  canvasDataUrl: z.string().max(12_000_000).optional(),
  hasSelfie: z.boolean().optional(),
  systemPrompt: z.string().max(4000).optional(),
  mode: z.enum(["illustration", "enhance", "mockup"]).optional(),
});

export const ShareAccessEnum = z.enum(["view", "comment", "edit"]);
const sharePayload = z.record(z.unknown());

/** POST /api/customizer-shares */
export const CreateShareRequestSchema = z.object({
  productId: z.string().min(1).max(100),
  access: ShareAccessEnum.optional().default("view"),
  payload: sharePayload,
});

/** PATCH /api/customizer-shares/[token] */
export const UpdateShareRequestSchema = z
  .object({ payload: sharePayload.optional(), access: ShareAccessEnum.optional() })
  .refine((v) => v.payload !== undefined || v.access !== undefined, {
    message: "payload or access required",
  });

/** POST /api/customizer-shares/[token] (comment) */
export const ShareCommentRequestSchema = z.object({
  body: z.string().trim().min(1, "Comment is required").max(2000),
});

export const ANALYTICS_EVENT_TYPES = [
  "pageview",
  "session_start",
  "form_submit",
  "customize_start",
  "customize_complete",
] as const;

/** POST /api/analytics/track */
export const TrackEventRequestSchema = z.object({
  event_type: z.enum(ANALYTICS_EVENT_TYPES),
  visitor_id: z.string().min(1).max(100),
  session_id: z.string().min(1).max(100),
  page: z.string().nullish(),
  referrer: z.string().nullish(),
  user_agent: z.string().nullish(),
  metadata: z.record(z.unknown()).nullish(),
});

// ── useCustomizer hook ──────────────────────────────────────────────────────

export {
  useCustomizer,
  getUploadUrl,
  type UseCustomizerConfig,
  type UseCustomizerReturn,
  type HandleAddToCartParams,
  type HandleAddToCartResult,
  type PrintTypePricingRow,
} from "./src/useCustomizer";
