"use client";

import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import type { Product, PrintZone, Material, ProductColorVariant } from "@udo-craft/shared";
import { EMBED_SOURCE, postToParent, parseParentOrigin } from "@/app/[locale]/embed/_lib/embed-bridge";
import { OrderPageInner } from "@/app/[locale]/order/_main";

interface EmbedCustomizerProps {
  productId: string;
  products: (Product & { size_chart_id?: string | null })[];
  sizeCharts: Record<string, { id: string; name: string; rows: Record<string, string>[] }>;
  printZones: Record<string, Record<string, PrintZone | null>>;
  materials: Material[];
  variants: ProductColorVariant[];
  categories: { id: string; name: string }[];
}

/**
 * Wraps the customiser for embedding in Wix.
 * - Hides checkout/ordering UI
 * - Sends "ready" message so the parent knows this product loaded
 * - Intercepts "add to cart" and posts the design to parent
 */
export default function EmbedCustomizer(props: EmbedCustomizerProps) {
  const searchParams = useSearchParams();
  const originParam = searchParams.get("origin");
  const parentOrigin = parseParentOrigin(originParam);
  const readySent = useRef(false);

  // Signal that this embed is ready and listening
  useEffect(() => {
    if (readySent.current) return;
    readySent.current = true;

    const product = props.products.find((p) => p.id === props.productId);
    if (!product) return;

    postToParent(
      {
        source: EMBED_SOURCE,
        type: "ready",
        product: { id: product.id, slug: product.slug, name: product.name },
      },
      parentOrigin
    );
  }, [props.products, props.productId, parentOrigin]);

  // Listen for messages from parent
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== parentOrigin) return;
      // Extend as needed for future parent->embed messages
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [parentOrigin]);

  // Pre-select the specified product and filter to only that product
  const filteredProducts = [props.products.find((p) => p.id === props.productId)].filter(Boolean) as typeof props.products;

  // Create a modified search params that makes the customiser open this product
  const url = new URL(window.location.href);
  url.searchParams.set("product", props.productId);
  window.history.replaceState({}, "", url);

  return (
    <OrderPageInner
      products={filteredProducts}
      sizeCharts={props.sizeCharts}
      printZones={props.printZones}
      materials={props.materials}
      variants={props.variants}
      categories={props.categories}
      loading={false}
      isEmbed={true}
      embedParentOrigin={parentOrigin}
    />
  );
}
