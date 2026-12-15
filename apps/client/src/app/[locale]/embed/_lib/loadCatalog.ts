"use client";

import type { Material, PrintZone, ProductColorVariant, Product } from "@udo-craft/shared";

export interface SizeChart {
  id: string;
  name: string;
  rows: Record<string, string>[];
}

export type PrintZonesByProduct = Record<string, { front?: PrintZone | null; back?: PrintZone | null }>;

export interface EmbedCatalog {
  products: (Product & { size_chart_id?: string | null })[];
  sizeCharts: Record<string, SizeChart>;
  printZones: PrintZonesByProduct;
  materials: Material[];
  variants: ProductColorVariant[];
}

async function jsonOr<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url);
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export async function loadEmbedCatalog(): Promise<EmbedCatalog> {
  const [products, charts, zones, materials, variants] = await Promise.all([
    jsonOr<(Product & { size_chart_id?: string | null })[]>("/api/products?active=true", []),
    jsonOr<SizeChart[]>("/api/size-charts", []),
    jsonOr<PrintZone[]>("/api/print-zones", []),
    jsonOr<Material[]>("/api/materials", []),
    jsonOr<ProductColorVariant[]>("/api/product-color-variants", []),
  ]);

  const sizeCharts: Record<string, SizeChart> = {};
  charts.forEach((chart) => {
    sizeCharts[chart.id] = chart;
  });

  const printZones: PrintZonesByProduct = {};
  products.forEach((product) => {
    printZones[product.id] = {};
  });
  zones.forEach((zone) => {
    if (!printZones[zone.product_id]) printZones[zone.product_id] = {};
    const sides = printZones[zone.product_id] as Record<string, PrintZone | null>;
    const side = zone.side ?? "front";
    if (!sides[side]) sides[side] = zone;
  });

  return { products, sizeCharts, printZones, materials, variants };
}
