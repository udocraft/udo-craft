"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { Product, PrintZone, Material, ProductColorVariant } from "@udo-craft/shared";
import type { PrintLayer } from "@udo-craft/shared";
import { track } from "@/lib/analytics";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Customizer, type CartItem } from "./_components/Customizer";
import { CartSummary, type ContactData } from "./_components/CartSummary";
import { SuccessModal } from "./_components/SuccessModal";
import { MobileCartBar } from "./_components/MobileCartBar";
import { DesktopCartPanel } from "./_components/DesktopCartPanel";
import { ProductGrid } from "./_components/ProductGrid";
import { StepHeader } from "./_components/StepHeader";
import { EMBED_SOURCE, postToParent, type EmbedDesign } from "../embed/_lib/embed-bridge";
// Simple inline loader to avoid hydration issues
function SimpleLoader() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
import { createClient } from "@/lib/supabase/client";
import { useAiQuota } from "@/hooks/useAiQuota";
import type { LoadedCustomizerShare } from "./_lib/customizerShare";
import { migrateLegacyCheckoutCart } from "./_lib/cart-migration";
import { takeHandoffFile } from "@/lib/upload-handoff";

// ── Types ─────────────────────────────────────────────────────────────────

interface ProductWithConfig extends Product {
  size_chart_id?: string | null;
  print_area_ids?: string[];
}

interface SizeChart { id: string; name: string; rows: Record<string, string>[]; }

const SESSION_KEY = "client-order-draft";

export interface OrderPageInnerProps {
  products: ProductWithConfig[];
  sizeCharts: Record<string, SizeChart>;
  printZones: Record<string, { front?: PrintZone | null; back?: PrintZone | null }>;
  materials: Material[];
  variants: ProductColorVariant[];
  categories: { id: string; name: string }[];
  loading: boolean;
  loadError?: string | null;
  isEmbed?: boolean;
  embedParentOrigin?: string;
}

export function OrderPageInner({
  products,
  sizeCharts,
  printZones,
  materials,
  variants,
  categories,
  loading,
  loadError,
  isEmbed = false,
  embedParentOrigin,
}: OrderPageInnerProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const aiQuota = useAiQuota(isAuthenticated);

  const checkAuth = useCallback(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }: { data: { user: { id: string } | null } }) => {
      setIsAuthenticated(!!data.user);
    });
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const t = useTranslations("checkout");
  const tE = useTranslations("editor");
  // "contact" is the single checkout page (contact, delivery, payment, summary).
  const [step, setStep] = useState<"select" | "contact">("select");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customizing, setCustomizing] = useState<ProductWithConfig | null>(null);
  const [editingCartIndex, setEditingCartIndex] = useState<number | null>(null);
  const [customizerInitialSize, setCustomizerInitialSize] = useState<string | null>(null);
  const [customizerInitialColor, setCustomizerInitialColor] = useState<string | null>(null);
  const [customizerInitialFile, setCustomizerInitialFile] = useState<File | null>(null);
  const [activeShare, setActiveShare] = useState<LoadedCustomizerShare | null>(null);
  const [contact, setContact] = useState<ContactData>({ name: "", email: "", phone: "", company: "", edrpou: "", socialNetwork: "telegram", socialHandle: "", delivery: "nova_poshta", novaPoshtaDetails: "", payment: "card", source: "", sourceDetails: "", deadline: "", comment: "" });
  const [extraFiles, setExtraFiles] = useState<File[]>([]);
  const [successEmail, setSuccessEmail] = useState<string | null>(null);
  const processedAddQueryRef = useRef(false);
  const processedPrintRef = useRef(false);
  const didRestoreRef = useRef(false);

  const buildPlainCartItem = useCallback((product: ProductWithConfig, variant: ProductColorVariant | null, size: string | null, color: string | null): CartItem => {
    const resolvedSize = size ?? ((Array.isArray(product.available_sizes) && product.available_sizes.length > 0 ? product.available_sizes[0] : "") as string);
    const resolvedColor = color ?? (variant ? materials.find((m) => m.id === variant.material_id)?.name ?? "Стандарт" : "Стандарт");
    const variantImages = variant?.images && Object.keys(variant.images).length > 0 ? variant.images : null;
    const productImage = variantImages?.front ?? (variantImages ? Object.values(variantImages)[0] : null) ?? product.images?.front ?? Object.values(product.images ?? {})[0] ?? "";
    return { productId: product.id, productName: product.name, productImage, productPrice: product.base_price_cents, unitPriceCents: product.base_price_cents, printCostCents: 0, quantity: 1, size: resolvedSize, color: resolvedColor, layers: [] };
  }, [materials]);

  // Session persistence — restore
  useEffect(() => {
    if (didRestoreRef.current) return;
    didRestoreRef.current = true;
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      const draft = raw ? JSON.parse(raw) : null;
      // Drafts saved before the review step was merged into checkout may say "review".
      if (draft?.step) setStep(draft.step === "select" ? "select" : "contact");
      if (draft?.contact) setContact((prev) => ({ ...prev, ...draft.contact }));
      if (Array.isArray(draft?.cart) && draft.cart.length > 0) {
        setCart(draft.cart.map((item: CartItem) => ({
          ...item,
          layers: (item.layers ?? []).map((l: PrintLayer) => ({ ...l, url: l.uploadedUrl ?? l.url ?? "", file: new File([], "restored") })),
        })));
        return;
      }
      const legacyRaw = sessionStorage.getItem("udo_cart");
      if (!legacyRaw) return;
      const migratedCart = migrateLegacyCheckoutCart(JSON.parse(legacyRaw));
      if (!migratedCart) {
        toast.error(tE("main.restoreFailed"));
        return;
      }

      const persistedCart = migratedCart.map((item) => ({
        ...item,
        layers: (item.layers ?? []).map((layer) => ({ ...layer, file: undefined })),
      }));
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({
        step: draft?.step ?? "select",
        contact: draft?.contact ?? contact,
        cart: persistedCart,
      }));
      sessionStorage.removeItem("udo_cart");
      setCart(migratedCart);
    } catch (error) {
      console.error("Failed to restore the saved order cart", error);
      toast.error(tE("main.restoreFailed"));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Session persistence — save
  useEffect(() => {
    if (!didRestoreRef.current) return;
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({
        step, contact,
        cart: cart.map((item) => ({
          ...item,
          layers: (item.layers ?? []).map((l) => ({ ...l, file: undefined, url: l.uploadedUrl ?? "" })),
          mockupDataUrl: undefined, mockupBackDataUrl: undefined, mockupsMap: undefined,
        })),
      }));
      window.dispatchEvent(new Event("udo_cart_update"));
    } catch { /* quota */ }
  }, [step, cart, contact]);

  // Handle URL query params (product pre-selection, edit mode)
  useEffect(() => {
    if (loading || products.length === 0) return;
    const shareToken = searchParams.get("share");
    if (shareToken) {
      fetch(`/api/customizer-shares/${encodeURIComponent(shareToken)}`)
        .then(async (r) => {
          if (!r.ok) throw new Error((await r.json()).error ?? tE("main.linkFailed"));
          return r.json() as Promise<LoadedCustomizerShare>;
        })
        .then((share) => {
          const p = products.find((x) => x.id === share.productId);
          if (!p) {
            toast.error(tE("main.linkProductGone"));
            return;
          }
          setActiveShare(share);
          setCustomizerInitialSize(share.payload.selectedSize);
          setCustomizerInitialColor(share.payload.selectedColor);
          setCustomizing(p);
        })
        .catch((err) => toast.error(err instanceof Error ? err.message : tE("main.linkFailed")));
      return;
    }
    // Print chosen on the home page prints catalogue: load its file once, keep it until
    // the visitor picks an item; the builder then adds it as a layer.
    const printId = searchParams.get("print");
    if (printId && !processedPrintRef.current) {
      processedPrintRef.current = true;
      void (async () => {
        try {
          const { data } = await createClient().from("print_presets").select("name,file_url").eq("id", printId).eq("is_active", true).maybeSingle();
          if (!data?.file_url) return;
          const res = await fetch(data.file_url as string);
          if (!res.ok) return;
          const blob = await res.blob();
          const ext = (blob.type.split("/")[1] || "png").replace("svg+xml", "svg");
          setCustomizerInitialFile(new File([blob], `${data.name}.${ext}`, { type: blob.type }));
          toast.info(tE("main.printSelected", { name: data.name as string }));
        } catch { /* the visitor can still add the print in the builder */ }
      })();
    }

    const pid = searchParams.get("product");
    const editIdx = searchParams.get("edit");

    if (editIdx !== null && !isNaN(Number(editIdx))) {
      const idx = Number(editIdx);
      // Legacy key first; otherwise the saved draft (links from /cart).
      const storedCart = sessionStorage.getItem("udo_cart") ?? JSON.stringify(JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? "{}").cart ?? []);
      if (storedCart) {
        try {
          const parsedCart = JSON.parse(storedCart) as CartItem[];
          if (parsedCart[idx]) {
            setCart(parsedCart);
            setEditingCartIndex(idx);
            const item = parsedCart[idx];
            const prod = products.find((x) => x.id === item.productId);
            if (prod) { setCustomizing(prod); setCustomizerInitialSize(item.size); setCustomizerInitialColor(item.color); }
            return;
          }
        } catch { /* ignore */ }
      }
    }

    if (pid) {
      const p = products.find((x) => x.id === pid || x.slug === pid);
      if (p) {
        setActiveCategory(((p as ProductWithConfig & { category_id?: string | null }).category_id) ?? null);
        const variantId = searchParams.get("variant");
        const color = searchParams.get("color");
        const selectedVariant = variantId
          ? variants.find((v) => v.id === variantId) ?? null
          : color
            ? variants.find((v) => { const materialName = materials.find((m) => m.id === v.material_id)?.name; return v.product_id === p.id && materialName === color; }) ?? (variants.find((v) => v.product_id === p.id) ?? null)
            : (variants.find((v) => v.product_id === p.id) ?? null);
        if (searchParams.get("add") === "1" && !processedAddQueryRef.current) {
          processedAddQueryRef.current = true;
          setCart((prev) => [...prev, buildPlainCartItem(p, selectedVariant, searchParams.get("size"), color)]);
          toast.success(t("addedToCart", { name: p.name }));
          router.replace("/order");
          return;
        }
        setCustomizerInitialSize(searchParams.get("size"));
        setCustomizerInitialColor(searchParams.get("color"));
        setCustomizing(p);
        // Image picked on the home page try-on: take it out of IndexedDB (once).
        const uploadId = searchParams.get("upload");
        if (uploadId) {
          void takeHandoffFile(uploadId).then((file) => { if (file) setCustomizerInitialFile(file); });
        }
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, products]);

  const handleAddItem = useCallback((item: CartItem) => {
    if (isEmbed && embedParentOrigin) {
      // In embed mode, send the design to the parent window instead of adding to local cart
      const printZone = item.printZone;
      const design: EmbedDesign = {
        v: 1,
        productId: item.productId,
        productSlug: products.find((p) => p.id === item.productId)?.slug ?? "",
        productName: item.productName,
        size: item.size,
        color: item.color,
        quantity: item.quantity,
        itemNote: item.itemNote,
        unitCents: item.unitPriceCents,
        printCents: item.printCostCents,
        totalCents: (item.unitPriceCents + item.printCostCents) * item.quantity,
        printSides: (item.layers ?? []).map((layer) => ({
          side: printZone?.side ?? "front",
          kind: layer.type ?? "print",
          sizeLabel: (printZone as any)?.label ?? printZone?.side,
          priceCents: item.printCostCents,
          url: layer.uploadedUrl ?? layer.url,
        })),
        mockupUrl: item.mockupUploadedUrl,
        createdAt: new Date().toISOString(),
      };
      postToParent(
        {
          source: EMBED_SOURCE,
          type: "add-to-cart",
          design,
        },
        embedParentOrigin
      );
      setCustomizing(null);
      setEditingCartIndex(null);
      setCustomizerInitialSize(null);
      setCustomizerInitialColor(null);
      setCustomizerInitialFile(null);
      return;
    }

    setCart((prev) => {
      if (editingCartIndex !== null) { const next = [...prev]; next[editingCartIndex] = item; return next; }
      return [...prev, item];
    });
    setEditingCartIndex(null);
    setCustomizerInitialSize(null);
    setCustomizerInitialColor(null);
    setCustomizerInitialFile(null);
    setCustomizing(null);
    track("customize_complete", { product_id: item.productId, quantity: item.quantity });
  }, [editingCartIndex, isEmbed, embedParentOrigin, products]);

  const totalCents = cart.reduce((sum, item) => sum + (item.unitPriceCents + item.printCostCents) * item.quantity, 0);
  const stepIdx = step === "select" ? 0 : 1;

  if (loading) {
    return <SimpleLoader />;
  }

  if (loadError && products.length === 0) {
    return (
      <main id="main" className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-lg font-bold">{tE("main.catalogFailed")}</p>
        <p className="max-w-md text-sm text-muted-foreground">{loadError}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          {tE("common.retry")}
        </button>
      </main>
    );
  }

  return (
    <>
      {customizing && (
        <Customizer
          product={customizing}
          printZones={printZones[customizing.id] ?? {}}
          sizeChart={customizing.size_chart_id ? sizeCharts[customizing.size_chart_id] : null}
          materials={materials}
          variants={variants.filter((v) => v.product_id === customizing.id)}
          onAdd={handleAddItem}
          onClose={() => { setCustomizing(null); setEditingCartIndex(null); setCustomizerInitialSize(null); setCustomizerInitialColor(null); setCustomizerInitialFile(null); setActiveShare(null); }}
          initialSize={editingCartIndex !== null ? cart[editingCartIndex]?.size : (customizerInitialSize ?? searchParams.get("size") ?? undefined)}
          initialColor={editingCartIndex !== null ? cart[editingCartIndex]?.color : (customizerInitialColor ?? searchParams.get("color") ?? undefined)}
          initialLayers={editingCartIndex !== null ? cart[editingCartIndex]?.layers : undefined}
          initialFile={editingCartIndex === null ? customizerInitialFile ?? undefined : undefined}
          existingMockupUploadedUrl={editingCartIndex !== null ? cart[editingCartIndex]?.mockupUploadedUrl : undefined}
          initialShare={activeShare ?? undefined}
          isAuthenticated={isAuthenticated}
          aiQuota={aiQuota}
          onAuthSuccess={() => setIsAuthenticated(true)}
        />
      )}

      {successEmail !== null && (
        <SuccessModal email={successEmail} onClose={() => router.push("/")} />
      )}

      <div className="flex flex-col flex-1 min-h-0">
        {/* Header with step indicator */}
        {!isEmbed && (
          <StepHeader
            step={step}
            stepIdx={stepIdx}
            cartLength={cart.length}
            onNavigate={setStep}
          />
        )}

        {/* Body */}
        <main id="main" className={`flex-1 min-h-0 flex ${step === "select" && !isEmbed ? "overflow-hidden" : ""}`}>
          <div className={`flex-1 ${step === "select" ? "overflow-y-auto" : ""}`}>
            <div className="mx-auto px-4 py-6 space-y-6 max-w-full">
              {step === "select" && (
                <ProductGrid
                  products={products}
                  variants={variants}
                  materials={materials}
                  categories={categories}
                  activeCategory={activeCategory}
                  onCategoryChange={setActiveCategory}
                  onCustomize={(prod, size, color) => {
                    setEditingCartIndex(null);
                    setActiveCategory(((prod as ProductWithConfig & { category_id?: string | null }).category_id) ?? null);
                    setCustomizerInitialSize(size);
                    setCustomizerInitialColor(color);
                    setCustomizing(prod);
                    track("customize_start", { product_id: prod.id });
                  }}
                  onAddWithoutPrint={(prod, size, color, variant) => {
                    setCart((prev) => [...prev, buildPlainCartItem(prod, variant, size, color)]);
                    toast.success(t("addedToCart", { name: prod.name }));
                  }}
                />
              )}

              {step === "contact" && (
                <CartSummary
                  cart={cart}
                  contact={contact}
                  setContact={setContact}
                  setStep={setStep}
                  onEditCartItem={(i) => { const prod = products.find((p) => p.id === cart[i]?.productId); if (!prod) return; setCustomizerInitialSize(null); setCustomizerInitialColor(null); setEditingCartIndex(i); setCustomizing(prod); }}
                  onSubmitSuccess={(email) => setSuccessEmail(email)}
                  extraFiles={extraFiles}
                  setExtraFiles={setExtraFiles}
                />
              )}
            </div>
          </div>

          {/* Desktop cart — collapsible on select step, hidden on contact/review */}
          {!isEmbed && (
            <DesktopCartPanel
              cart={cart}
              totalCents={totalCents}
              onCheckout={() => setStep("contact")}
              onEdit={(i) => { const prod = products.find((p) => p.id === cart[i]?.productId); if (!prod) return; setCustomizerInitialSize(null); setCustomizerInitialColor(null); setEditingCartIndex(i); setCustomizing(prod); }}
              onRemove={(i) => setCart((prev) => prev.filter((_, idx) => idx !== i))}
              collapsible={step === "select"}
              hidden={step === "contact"}
            />
          )}

          {!isEmbed && (
            <MobileCartBar
              hidden={step === "contact"}
              cart={cart}
              totalCents={totalCents}
              onCheckout={() => setStep("contact")}
              onRemove={(i) => setCart((prev) => prev.filter((_, idx) => idx !== i))}
              onEdit={(i) => { const prod = products.find((p) => p.id === cart[i]?.productId); if (!prod) return; setCustomizerInitialSize(null); setCustomizerInitialColor(null); setEditingCartIndex(i); setCustomizing(prod); }}
            />
          )}
        </main>
      </div>
    </>
  );
}
