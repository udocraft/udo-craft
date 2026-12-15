"use client";

import { useState, useEffect, Suspense } from "react";
import type { Product, PrintZone, Material, ProductColorVariant } from "@udo-craft/shared";
import { loadEmbedCatalog } from "../../_lib/loadCatalog";
import { MotionProvider } from "@/components/MotionProvider";
import EmbedCustomizer from "./_components/EmbedCustomizer";

interface ProductWithConfig extends Product {
  size_chart_id?: string | null;
}

interface SizeChart {
  id: string;
  name: string;
  rows: Record<string, string>[];
}

function SimpleLoader() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function EmbedCustomizePageLoader({ params }: { params: { productId: string } }) {
  const [products, setProducts] = useState<ProductWithConfig[]>([]);
  const [sizeCharts, setSizeCharts] = useState<Record<string, SizeChart>>({});
  const [printZones, setPrintZones] = useState<Record<string, Record<string, PrintZone | null>>>({});
  const [materials, setMaterials] = useState<Material[]>([]);
  const [variants, setVariants] = useState<ProductColorVariant[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const catalog = await loadEmbedCatalog();

        if (cancelled) return;

        setProducts(catalog.products);
        setMaterials(catalog.materials);
        setVariants(catalog.variants);
        setSizeCharts(catalog.sizeCharts);

        // Convert printZones to the format OrderPageInner expects
        const printZonesMap: Record<string, Record<string, PrintZone | null>> = {};
        catalog.products.forEach((p) => {
          printZonesMap[p.id] = catalog.printZones[p.id] || {};
        });
        setPrintZones(printZonesMap);

        // Load categories (not in loadEmbedCatalog yet, so fetch separately)
        try {
          const catRes = await fetch("/api/categories");
          if (catRes.ok) {
            const cats = await catRes.json();
            if (!cancelled) setCategories(cats || []);
          }
        } catch {
          // Categories are optional
        }
      } catch (err) {
        console.error("Failed to load embed catalog:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <SimpleLoader />;
  }

  return (
    <EmbedCustomizer
      productId={params.productId}
      products={products}
      sizeCharts={sizeCharts}
      printZones={printZones}
      materials={materials}
      variants={variants}
      categories={categories}
    />
  );
}

export default function EmbedCustomizePage({ params }: { params: { productId: string } }) {
  return (
    <MotionProvider>
      <Suspense fallback={<SimpleLoader />}>
        <EmbedCustomizePageLoader params={params} />
      </Suspense>
    </MotionProvider>
  );
}
