"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import type { Product, PrintZone, PrintZonesMap, Material, ProductColorVariant } from "@udo/shared";
import { resolveProductImages, getCustomizableImages } from "@udo/shared";
import { OrderPageInner } from "./_main";
import { OrderSkeleton } from "./_components/OrderSkeleton";
import { MotionProvider } from "@/components/MotionProvider";

interface ProductWithConfig extends Product {
  size_chart_id?: string | null;
  print_area_ids?: string[];
}

interface SizeChart { id: string; name: string; rows: Record<string, string>[]; }

function OrderPageLoader() {
  const searchParams = useSearchParams();

  const [products, setProducts] = useState<ProductWithConfig[]>([]);
  const [sizeCharts, setSizeCharts] = useState<Record<string, SizeChart>>({});
  const [printZones, setPrintZones] = useState<Record<string, PrintZonesMap>>({});
  const [materials, setMaterials] = useState<Material[]>([]);
  const [variants, setVariants] = useState<ProductColorVariant[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    /** Without these an order could get the wrong colour or print size, so a failure stops the page. */
    const required = async <T,>(url: string): Promise<T[]> => {
      const res = await fetch(url);
      const rows: unknown = res.ok ? await res.json() : null;
      if (!Array.isArray(rows)) throw new Error(`${url}: ${res.status}`);
      return rows as T[];
    };
    /** Size tables and category filters: the page only shows less without them. */
    const optional = <T,>(url: string): Promise<T[]> => required<T>(url).catch(() => []);

    const load = async () => {
      setLoading(true);
      setLoadFailed(false);

      const [prods, charts, zones, mats, vars, cats] = await Promise.all([
        required<ProductWithConfig>("/api/products?active=true"),
        optional<SizeChart>("/api/size-charts"),
        required<PrintZone>("/api/print-zones"),
        required<Material>("/api/materials"),
        required<ProductColorVariant>("/api/product-color-variants"),
        optional<{ id: string; name: string }>("/api/categories"),
      ]);

      if (cancelled) return;

      setProducts(prods);
      setMaterials(mats);
      setVariants(vars);
      setCategories(cats);

      const map: Record<string, SizeChart> = {};
      charts.forEach((c) => { map[c.id] = c; });
      setSizeCharts(map);

      const zoneMap: Record<string, PrintZonesMap> = {};
      prods.forEach((p) => { zoneMap[p.id] = {}; });
      zones.forEach((z) => {
        if (!zoneMap[z.product_id]) zoneMap[z.product_id] = {};
        const side = String((z as any).side ?? "front");
        if (!zoneMap[z.product_id][side]) zoneMap[z.product_id][side] = z;
      });
      setPrintZones(zoneMap);
      setLoading(false);
    };
    load().catch((error) => {
      if (cancelled) return;
      console.error("Order page catalogue failed to load:", error);
      setLoadFailed(true);
      setLoading(false);
    });

    return () => { cancelled = true; };
  }, [attempt]);

  void searchParams;

  return (
    <OrderPageInner
      products={products}
      sizeCharts={sizeCharts}
      printZones={printZones}
      materials={materials}
      variants={variants}
      categories={categories}
      loading={loading}
      loadFailed={loadFailed}
      onRetryLoad={() => setAttempt((n) => n + 1)}
    />
  );
}

export default function OrderPage() {
  return (
    <MotionProvider>
      <Suspense fallback={<OrderSkeleton />}>
        <OrderPageLoader />
      </Suspense>
    </MotionProvider>
  );
}
