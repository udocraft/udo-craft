"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import type { PrintLayer, PrintTypeId, SidebarTabId } from "@udo/shared";
import type { Product, PrintZone, Material, ProductColorVariant } from "@udo/shared";
import { PriceDetails } from "./PriceDetails";
import { LayersButton } from "./LayersButton";
import { CustomizerLayout, useVisibleArea, type EditorLayout } from "./CustomizerLayout";
import { ProductOptions } from "./ProductOptions";
import { CustomizerCanvas } from "./CustomizerCanvas";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import { Check, ChevronUp, Copy, HelpCircle, Loader2, MessageSquare, Save, Share2 } from "lucide-react";
import { useCustomizerState } from "./useCustomizerState";
import { canSaveLayer } from "./useCustomizerDraft";
import { CustomizerTour, TOUR_STORAGE_KEY } from "./CustomizerTour";
import { PreviewGrid } from "./PreviewGrid";
import EditorTools from "./editor/EditorSidebar";
import PrintsPanel from "./editor/PrintsPanel";
import DrawPanel from "./editor/DrawPanel";
import TextPanel from "./editor/TextPanel";
import UploadPanel from "./editor/UploadPanel";
import MobileSheet from "./editor/MobileSheet";
import { LayerActions, LayerSettings, type LayerSettingsGroup } from "./editor/LayerSettings";
import type { TextLayerPatch } from "./editor/TextPanel";
import LayersList from "@/components/LayersList";
import type { TextComposition } from "@udo/shared";
import { useLayersBadge } from "@/hooks/useLayersBadge";
import type { AiQuotaState } from "@/hooks/useAiQuota";
import { PaywallModal } from "@/components/PaywallModal";
import { AuthModal } from "@/components/AuthModal";
import { cancelRemoveBg, removeBgClient } from "@/lib/remove-bg-client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { CustomizerShareComment, LoadedCustomizerShare, ShareAccess } from "../_lib/customizerShare";
import { buildSharePayload } from "../_lib/customizerShare";
import { nextBuyStep } from "../_lib/buyStep";
import { useMediaQuery } from "@/hooks/use-media-query";
import { INK_BLACK, readableInk } from "@/lib/canvas-colors";
import { cn } from "@/lib/utils";
import { DURATION, EASE_OUT } from "@/lib/motion";

interface ProductWithConfig extends Product {
  size_chart_id?: string | null;
  print_area_ids?: string[];
}

interface SizeChart {
  id: string;
  name: string;
  rows: Record<string, string>[];
}

export interface CartItem {
  productId: string;
  productName: string;
  productImage: string;
  productPrice: number;
  unitPriceCents: number;
  printCostCents: number;
  quantity: number;
  size: string;
  color: string;
  itemNote?: string;
  layers?: PrintLayer[];
  mockupDataUrl?: string;
  mockupUploadedUrl?: string;
  mockupBackDataUrl?: string;
  mockupsMap?: Record<string, string>;
  offsetTopMm?: number;
  printZone?: PrintZone | null;
  /** Shared by the sizes and colours of one design. */
  designGroupId?: string;
}

export interface CustomizerProps {
  product: ProductWithConfig;
  printZones: { front?: PrintZone | null; back?: PrintZone | null };
  sizeChart?: SizeChart | null;
  materials: Material[];
  variants: ProductColorVariant[];
  /** One item per size and colour of the design. */
  onAdd: (items: CartItem[]) => void;
  onClose: () => void;
  initialSize?: string;
  initialColor?: string;
  /** The design being edited: its lines in the cart. */
  editItems?: CartItem[];
  /** Image chosen before opening (home page try-on): added as a layer on open. */
  initialFile?: File;
  autoOpenCanvas?: boolean;
  initialShare?: LoadedCustomizerShare;
  isAuthenticated: boolean;
  aiQuota: AiQuotaState;
  onAuthSuccess?: () => void;
}

export function Customizer({
  product,
  printZones,
  sizeChart,
  materials,
  variants,
  onAdd,
  onClose,
  initialSize,
  initialColor,
  editItems,
  initialFile,
  initialShare,
  isAuthenticated,
  aiQuota,
  onAuthSuccess,
}: CustomizerProps) {
  const area = useVisibleArea();
  const s = useCustomizerState({
    product, printZones, materials, variants, onAdd,
    initialSize, initialColor, editItems,
    initialSharePayload: initialShare?.payload,
  });

  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [tourOpen, setTourOpen] = useState(false);
  /** Phones: the panel with colour, size, quantity and the price breakdown. */
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [sizeRequest, setSizeRequest] = useState(0);
  /** Set when the buy button sends the customer to a print that has no size yet. */
  const [printRequest, setPrintRequest] = useState(0);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const isWide = useMediaQuery("(min-width: 1280px)");
  const isSideways = useMediaQuery("(orientation: landscape) and (max-height: 500px)");
  const layout: EditorLayout = isDesktop ? "desktop" : isSideways ? "sideways" : "phone";
  const [paywallOpen, setPaywallOpen] = useState(false);
  const tShare = useTranslations("share");
  const t = useTranslations("editor");
  const tCol = useTranslations("collections");
  const [shareOpen, setShareOpen] = useState(false);
  const [drawingEditLayerId, setDrawingEditLayerId] = useState<string | null>(null);
  const [shareAccess, setShareAccess] = useState<ShareAccess>(initialShare?.access ?? "comment");
  const [shareUrl, setShareUrl] = useState(initialShare && typeof window !== "undefined" ? `${window.location.origin}/order?share=${initialShare.token}` : "");
  const [shareToken, setShareToken] = useState<string | null>(initialShare?.token ?? null);
  const [shareLoading, setShareLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareAuthOpen, setShareAuthOpen] = useState(false);
  const [comments, setComments] = useState<CustomizerShareComment[]>(initialShare?.comments ?? []);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentLoading, setCommentLoading] = useState(false);

  const isSharedSession = Boolean(initialShare);
  const canEditShare = !initialShare || initialShare.access === "edit";
  const canCommentShare = initialShare?.access === "comment" || initialShare?.access === "edit";
  const isReadOnly = isSharedSession && (!canEditShare || !isAuthenticated);

  // The editor covers the page: keep the keyboard and screen readers out of what is behind it.
  // Notifications and dialogs stay reachable.
  useEffect(() => {
    let page: Element | null = document.getElementById("main");
    while (page?.parentElement && page.parentElement !== document.body) page = page.parentElement;
    const covered = [page, document.querySelector(".skip-link"), document.querySelector(".consent-banner")]
      .filter((el): el is Element => el !== null && !el.hasAttribute("inert"));
    covered.forEach((el) => el.setAttribute("inert", ""));
    return () => covered.forEach((el) => el.removeAttribute("inert"));
  }, []);
  const currentPayload = useMemo(() => buildSharePayload({
    productId: product.id,
    selectedColor: s.selectedColor,
    selectedSize: s.selectedSize,
    quantity: s.singleQuantity,
    itemNote: s.itemNote,
    activeSide: s.activeSide,
    layers: s.layers,
    pick: s.multi ? s.pick : undefined,
  }), [product.id, s.selectedColor, s.selectedSize, s.singleQuantity, s.itemNote, s.activeSide, s.layers, s.multi, s.pick]);

  const copyShareUrl = async (url = shareUrl) => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Safari refuses clipboard writes that are not directly inside a tap; the Copy button still works.
    }
  };

  /** Create the link (first time) or save the current design / access to it. Returns the URL. */
  const saveShare = async (access: ShareAccess): Promise<string | null> => {
    setShareLoading(true);
    try {
      const res = await fetch(shareToken ? `/api/customizer-shares/${shareToken}` : "/api/customizer-shares", {
        method: shareToken ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, access, payload: currentPayload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const url = data.url ?? `${window.location.origin}/order?share=${data.token}`;
      setShareToken(data.token);
      setShareUrl(url);
      return url;
    } catch {
      toast.error(tShare("error"));
      return null;
    } finally {
      setShareLoading(false);
    }
  };

  /** One tap: sign-in if needed, then the link is created and copied before any option is asked. */
  const openShare = async () => {
    if (isSharedSession) { setShareOpen(true); return; }
    if (!isAuthenticated) { setShareAuthOpen(true); return; }
    setShareOpen(true);
    if (!shareUrl) await copyShareUrl((await saveShare(shareAccess)) ?? "");
  };

  const changeAccess = (access: ShareAccess) => {
    setShareAccess(access);
    if (shareToken) void saveShare(access);
  };

  const updateShare = async () => {
    if (await saveShare(shareAccess)) toast.success(tShare("updated"));
  };

  const nativeShare = () => void navigator.share?.({ title: product.name, url: shareUrl }).catch(() => {});

  const postComment = async () => {
    if (!initialShare || !commentDraft.trim()) return;
    if (!isAuthenticated) {
      setShareOpen(false);
      setShareAuthOpen(true);
      return;
    }
    setCommentLoading(true);
    try {
      const res = await fetch(`/api/customizer-shares/${initialShare.token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: commentDraft }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(t("customizer.commentFailed"));
      setComments((prev) => [...prev, data]);
      setCommentDraft("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tShare("error"));
    } finally {
      setCommentLoading(false);
    }
  };

  // Tab title badge — shows layer count
  useLayersBadge(s.layers.length, `${product.name} — U:DO`);

  const startTour = useCallback(() => {
    // The tour points at the tools and the canvas, so nothing may cover them.
    setMode("edit");
    setOptionsOpen(false);
    s.setActiveTab(null);
    s.setActiveLayerId(null);
    setTourOpen(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // First-visit onboarding tour (once per browser)
  useEffect(() => {
    if (isReadOnly) return;
    let seen = false;
    try { seen = localStorage.getItem(TOUR_STORAGE_KEY) === "1"; } catch { /* storage blocked */ }
    if (seen) return;
    const timer = setTimeout(startTour, 900);
    return () => clearTimeout(timer);
  }, [isReadOnly, startTour]);

  const productImages: Record<string, string> =
    (s.selectedVariant?.images && Object.keys(s.selectedVariant.images).length > 0
      ? s.selectedVariant.images
      : product.images ?? {}) as Record<string, string>;

  const closeTour = () => {
    setTourOpen(false);
    try { localStorage.setItem(TOUR_STORAGE_KEY, "1"); } catch { /* storage blocked */ }
  };

  const changeMode = (next: "edit" | "preview") => {
    if (next === mode) return;
    if (next === "preview") {
      // Fresh capture of the active side so the preview reflects the latest edits
      const dataUrl = s.captureRef.current?.() ?? "";
      if (dataUrl.startsWith("data:image")) s.setMockups((prev) => ({ ...prev, [s.activeSide]: dataUrl }));
      s.setActiveTab(null);
      s.setActiveLayerId(null);
      setOptionsOpen(false);
    }
    setMode(next);
  };

  // Image handed over from the home page try-on: add it once, as soon as print
  // prices are loaded (so the layer gets a size and price), or after 2.5 s anyway.
  const initialFileAdded = React.useRef<File | null>(null);
  useEffect(() => {
    if (!s.mounted || !initialFile || isReadOnly || initialFileAdded.current === initialFile) return;
    const add = () => {
      if (initialFileAdded.current === initialFile) return;
      initialFileAdded.current = initialFile;
      s.addLayer(initialFile);
    };
    if (s.printPricing.length > 0) { add(); return; }
    const timer = setTimeout(add, 2500);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.mounted, initialFile, isReadOnly, s.printPricing.length]);

  // The preview shows every printed side, in the colour that is chosen now.
  useEffect(() => {
    if (mode === "preview") void s.refreshMockups();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, s.selectedColor]);

  if (!s.mounted) return null;

  /** What really happens on leaving: designs from the cart are not autosaved, new ones are. */
  const leaveText = editItems?.length ? "leave.cart" : s.layers.every(canSaveLayer) ? "leave.saved" : "leave.uploading";

  const handleClose = () => {
    if (s.layers.length > 0 && !isReadOnly) setLeaveOpen(true);
    else onClose();
  };

  /** On phones the new layer's settings take the place of the tool that added it. */
  const closeToolOnPhone = () => { if (!isDesktop) s.setActiveTab(null); };

  const selectLayer = (id: string | null) => {
    s.setActiveLayerId(id);
    if (id && !isDesktop) {
      s.setActiveTab(null);
      setOptionsOpen(false);
    }
  };

  const openTab = (tab: SidebarTabId | null) => {
    setOptionsOpen(false);
    if (tab && mode === "preview") setMode("edit");
    s.setActiveTab(tab);
  };

  const openOptions = () => {
    s.setActiveTab(null);
    s.setActiveLayerId(null);
    setOptionsOpen(true);
  };

  const addLayer = (file: File) => {
    if (isReadOnly) return;
    s.addLayer(file);
    closeToolOnPhone();
  };
  const garmentHex = materials.find((m) => m.id === s.selectedVariant?.material_id)?.hex_code;
  const addTextLayer = () => {
    if (isReadOnly) return;
    s.addTextLayer();
    s.setLayersWithRef((prev) => prev.map((l, i) => (i === prev.length - 1 ? { ...l, textColor: readableInk(l.textColor ?? INK_BLACK, garmentHex) } : l)));
    closeToolOnPhone();
  };

  const handleAddComposition = (composition: TextComposition) => {
    const now = Date.now();
    const placeholder = new File([], "text-layer.txt", { type: "text/plain" });
    const minSizeRow = s.printPricing
      .filter((r) => r.print_type === "dtf")
      .sort((a, b) => (a.size_min_cm + a.size_max_cm) / 2 - (b.size_min_cm + b.size_max_cm) / 2)[0];
    const base = {
      file: placeholder, url: "", type: "dtf" as const, side: s.activeSide,
      kind: "text" as const,
      sizeLabel: minSizeRow?.size_label, sizeMinCm: minSizeRow?.size_min_cm, sizeMaxCm: minSizeRow?.size_max_cm,
    };
    const comboId = `text-combo-${now}`;
    const newLayers = composition.layers.map((cl, i) => ({
      ...base,
      id: `text-${now}-${i}`,
      comboId,
      isComboChild: i > 0,
      textContent: cl.textContent,
      textFont: cl.textFont,
      textFontSize: cl.textFontSize,
      textColor: readableInk(cl.textColor, garmentHex),
      textAlign: cl.textAlign,
      textBold: cl.textBold,
      textItalic: cl.textItalic,
      textCurve: cl.textCurve,
      transform: cl.offsetY
        // Offsets were drawn for full-size text; prints start at the smallest size.
        ? { left: 0, top: 260 + cl.offsetY * 0.4, scaleX: 1, scaleY: 1, angle: 0, flipX: false }
        : undefined,
    }));
    s.setLayersWithHistory((prev) => [...prev, ...newLayers]);
    s.setActiveLayerId(newLayers[0].id);
    closeToolOnPhone();
  };

  const selectedLayer = s.layers.find((l) => l.id === s.activeLayerId) ?? null;

  // ── Shared layer handler props ────────────────────────────────────────

  const layerHandlerProps = {
    layers: s.layers,
    activeSide: s.activeSide,
    activeLayerId: s.activeLayerId,
    onSelect: selectLayer,
    onDelete: s.handleDelete,
    onDuplicate: s.duplicateLayer,
    onReorder: (layers: PrintLayer[]) => s.setLayersWithHistory(layers),
  };

  // ── Panel content helper ──────────────────────────────────────────────

  const panelContent = (tab: SidebarTabId | null) => {
    if (!tab) return null;
    if (isReadOnly) {
      return (
        <div className="p-4 space-y-3">
          <p className="text-sm font-medium">{t("customizer.previewTitle")}</p>
          <p className="text-xs text-muted-foreground">
            {canEditShare && !isAuthenticated
              ? t("customizer.previewSignIn")
              : canCommentShare ? t("customizer.previewViewComment") : t("customizer.previewViewOnly")}
          </p>
          {canEditShare && !isAuthenticated && <Button type="button" variant="outline" size="sm" onClick={() => setPaywallOpen(true)}>{t("customizer.signInToEdit")}</Button>}
          {canCommentShare && <Button type="button" variant="outline" size="sm" onClick={() => setShareOpen(true)}><MessageSquare className="size-4" /> {t("customizer.comments")}</Button>}
        </div>
      );
    }
    if (tab === "prints") return <PrintsPanel activeSide={s.activeSide} printPricing={s.printPricing} onAddLayer={addLayer} isAuthenticated={isAuthenticated} aiQuota={aiQuota} onPaywall={() => setPaywallOpen(true)} />;
    if (tab === "draw") return (
      <DrawPanel
        fabricCanvasRef={s.fabricCanvasRef}
        layers={s.layers} activeSide={s.activeSide} activeLayerId={s.activeLayerId}
        onAddLayer={addLayer}
        onReplaceDrawLayer={(id, file) => s.setLayersWithRef((prev) => prev.map((l) => {
          if (l.id !== id) return l;
          return { ...l, file, kind: "drawing", url: URL.createObjectURL(file), uploadedUrl: undefined };
        }))}
        setLayersWithRef={s.setLayersWithRef}
        printZoneBounds={{ left: 0, top: 0, width: 0, height: 0 }}
        editRequestLayerId={drawingEditLayerId}
        onEditRequestHandled={() => setDrawingEditLayerId(null)}
        garmentImageUrl={productImages[s.activeSide] ?? Object.values(productImages)[0] ?? null}
      />
    );
    if (tab === "text") return (
      <TextPanel
        onAddTextLayer={addTextLayer}
        onAddComposition={handleAddComposition}
      />
    );
    if (tab === "upload") return <UploadPanel activeSide={s.activeSide} onFileAdd={addLayer} />;
    if (tab === "layers") return (
      <div className="px-4 pb-4">
        {s.layers.filter((l) => l.side === s.activeSide).length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">{t("customizer.noLayers")}</p>
        ) : (
          <LayersList {...layerHandlerProps} />
        )}
      </div>
    );
    return null;
  };

  const tabLabel = (tab: SidebarTabId | null) => {
    if (tab === "upload") return t("tabs.uploadTitle");
    if (tab === "prints" || tab === "draw" || tab === "text" || tab === "layers") return t(`tabs.${tab}`);
    return "";
  };

  // ── Layer settings ────────────────────────────────────────────────────

  const removeBackground = async (layer: PrintLayer) => {
    s.setRemovingBg(true);
    try {
      s.handleRemoveBg(layer.id, await removeBgClient(layer.url));
    } catch {
      toast.error(t("canvas.removeBgFailed"));
    } finally {
      s.setRemovingBg(false);
    }
  };

  const centerLayer = () => {
    const fabricCanvas = s.fabricCanvasRef.current;
    const object = fabricCanvas?.getActiveObject();
    if (!fabricCanvas || !object) return;
    // Layer positions are in the 520-unit design space, whatever the size on screen.
    object.set({ left: (520 - object.getScaledWidth()) / 2, top: (520 - object.getScaledHeight()) / 2 });
    object.setCoords();
    fabricCanvas.fire("object:modified", { target: object });
  };

  const layerSettings = (layer: PrintLayer) => (
    <LayerSettings
      key={`${layer.id}-${printRequest}`}
      layer={layer}
      pricing={s.printPricing}
      pricingFailed={s.pricingFailed}
      onRetryPricing={() => void s.loadPrintPricing()}
      quantity={s.tierQuantity}
      onPatch={(patch) => s.handleTextChange(layer.id, patch as TextLayerPatch)}
      onTypeChange={(type: PrintTypeId) => s.handleTypeChange(layer.id, type)}
      onSizeChange={(sizeLabel) => {
        // Choosing a size wins over an earlier resize by hand.
        const object = s.fabricCanvasRef.current?.getObjects().find((o) => (o as { _layerId?: string })._layerId === layer.id);
        if (object) (object as { _userScaled?: boolean })._userScaled = false;
        s.handleSizeLabelChange(layer.id, sizeLabel);
      }}
      onRemoveBackground={() => void removeBackground(layer)}
      removingBackground={s.removingBg}
      onEditDrawing={() => { s.setActiveTab("draw"); setDrawingEditLayerId(layer.id); }}
      tabbed={!isDesktop}
      initialGroup={(printRequest > 0 && !layer.sizeLabel ? "print" : undefined) as LayerSettingsGroup | undefined}
    />
  );

  const layerActions = (layer: PrintLayer) => (
    <LayerActions
      onCenter={centerLayer}
      onDuplicate={() => s.duplicateLayer(layer.id)}
      onDelete={() => { s.handleDelete(layer.id); s.setActiveLayerId(null); }}
    />
  );

  const layerTitle = (layer: PrintLayer) =>
    layer.kind === "text" ? t("tabs.text") : layer.kind === "drawing" ? t("tabs.draw") : t("layers.image");

  // ── Product options ───────────────────────────────────────────────────

  const options = (
    <ProductOptions
      product={product}
      variants={variants}
      materials={materials}
      selectedColor={s.selectedColor}
      selectedSize={s.selectedSize}
      quantity={s.singleQuantity}
      textInks={s.layers.filter((l) => l.kind === "text").map((l) => l.textColor ?? INK_BLACK)}
      onColor={s.showColor}
      onSize={s.setSelectedSize}
      onQuantity={s.setSingleQuantity}
      multi={s.multi}
      onToggleMulti={s.toggleMulti}
      pick={s.pick}
      onPick={s.setPick}
      onPickColor={s.togglePickedColor}
      onChangeProduct={handleClose}
      readOnly={isReadOnly}
      sizeRequest={sizeRequest}
    >
      {!isDesktop && product.base_price_cents > 0 && s.nextDiscount && (
        <p className="text-sm text-muted-foreground">{t("qty.toNext", { n: s.nextDiscount.missing, pct: s.nextDiscount.discountPct })}</p>
      )}
      <PriceDetails
        basePriceCents={product.base_price_cents}
        discountGrid={product.discount_grid}
        discountPct={s.discountPct}
        quantity={s.quantity}
        layers={s.layers}
        pricing={s.printPricing}
        itemNote={s.itemNote}
        setItemNote={s.setItemNote}
        readOnly={isReadOnly}
      />
    </ProductOptions>
  );

  // ── Buy bar ───────────────────────────────────────────────────────────

  /** The layer whose settings are open. Until it is done, the main button finishes the layer and not the order. */
  const showLayer = mode === "edit" && !isReadOnly ? selectedLayer : null;
  const finishLayer = () => {
    closeToolOnPhone();
    s.setActiveLayerId(null);
  };

  const buyStep = nextBuyStep({ sizes: product.available_sizes, selectedSize: s.selectedSize, layers: s.layers, multi: s.multi, quantity: s.quantity });

  /** The button is never dead: it leads to the choice that is still missing. */
  const buy = () => {
    if (mode === "preview" && buyStep.step !== "ready") setMode("edit");
    if (buyStep.step === "size" || buyStep.step === "quantity") {
      openOptions();
      setSizeRequest((n) => n + 1);
    } else if (buyStep.step === "printSize") {
      if (s.printPricing.length === 0) void s.loadPrintPricing(); // sizes fill in by themselves once it loads
      setOptionsOpen(false);
      s.setActiveTab(null);
      if (buyStep.layer.side !== s.activeSide) s.setActiveSide(buyStep.layer.side);
      s.setActiveLayerId(buyStep.layer.id);
      setPrintRequest((n) => n + 1);
    } else void s.handleAddToCart();
  };

  const busy = s.addingToCart || s.removingBg;
  const units = t("qty.units", { n: s.quantity });
  const summary = s.multi ? units : [variants.length > 0 && s.selectedColor, s.selectedSize, units].filter(Boolean).join(" · ");
  // Some products have no price in the catalogue: a manager works it out.
  const total = s.total > 0 || s.quantity === 0 ? formatMoney(s.total * 100) : tCol("priceOnRequest");
  const discountHint = product.base_price_cents > 0 && s.nextDiscount && t("qty.toNext", { n: s.nextDiscount.missing, pct: s.nextDiscount.discountPct });
  const price = <span className="block text-lg font-semibold leading-tight tabular-nums">{total}</span>;
  const buyBar = (
    <div className="shrink-0 border-t border-border bg-card px-4 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))]">
      <div className={cn("mx-auto flex w-full max-w-2xl items-center justify-between gap-3", isDesktop && "flex-col items-stretch gap-2")}>
        {isDesktop ? (
          <div>
            <p className="min-h-5 text-sm text-muted-foreground">{discountHint}</p>
            <p className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-sm font-medium">
                {units}{s.discountPct > 0 && <span className="ml-2 text-success">−{s.discountPct}%</span>}
              </span>
              <span className="shrink-0 text-2xl font-semibold tabular-nums tracking-tight" aria-live="polite">{total}</span>
            </p>
          </div>
        ) : (
          <button
            type="button" data-tour="price" aria-expanded={optionsOpen} aria-label={`${t("common.qtyPrice")}: ${total}, ${summary}`}
            onClick={() => (optionsOpen ? setOptionsOpen(false) : openOptions())}
            className="-ml-2 flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="min-w-0">
              {price}
              <span className="block truncate text-xs text-muted-foreground">{summary}</span>
            </span>
            <ChevronUp className={cn("size-4 shrink-0 text-muted-foreground transition-transform", optionsOpen && "rotate-180")} aria-hidden="true" />
          </button>
        )}
        {showLayer ? (
          <Button key="done" type="button" className={cn("shrink-0 font-semibold", isDesktop && "w-full")} disabled={busy} onClick={finishLayer}>
            {t("common.done")}
          </Button>
        ) : !isReadOnly && (
          // It takes the place of "Done": the second click of a double click must not order.
          <Button key="buy" data-tour="actions" type="button" className={cn("shrink-0 font-semibold", isDesktop && "w-full")} disabled={busy} onClick={(e) => { if (e.detail <= 1) buy(); }}>
            {busy ? (
              <><Loader2 className="size-4 animate-spin" aria-hidden="true" /> {t(s.removingBg ? "common.removingBg" : "common.adding")}</>
            ) : t(buyStep.step === "size" ? "buy.chooseSize" : buyStep.step === "quantity" ? "buy.enterQuantity" : buyStep.step === "printSize" ? "buy.choosePrintSize" : isDesktop ? "common.addToOrder" : "common.add")}
          </Button>
        )}
      </div>
    </div>
  );

  /** Phones: a panel under the garment takes the room of the side switch and the round buttons. */
  const phonePanelOpen = !isDesktop && (!!s.activeTab || optionsOpen || !!selectedLayer);

  // ── Canvas ────────────────────────────────────────────────────────────

  const canvas = (
    <CustomizerCanvas
      product={product}
      printZones={printZones}
      layers={s.layers}
      activeSide={s.activeSide}
      activeLayerId={s.activeLayerId}
      selectedVariantImages={
        s.selectedVariant?.images && Object.keys(s.selectedVariant.images).length > 0
          ? s.selectedVariant.images as Record<string, string>
          : undefined
      }
      canvasSaveRef={s.canvasSaveRef}
      captureRef={s.captureRef}
      capturePrintsRef={s.capturePrintsRef}
      garmentColor={garmentHex}
      fabricCanvasRef={s.fabricCanvasRef}
      onSideChange={(side) => {
        s.setActiveLayerId(null);
        s.setActiveSide(side);
      }}
      onSave={(dataUrl, side, mm) => { s.setMockups((prev) => ({ ...prev, [side]: dataUrl })); s.setOffsetTopMm(mm); }}
      onOffsetChange={s.setOffsetTopMm}
      onLayerSelect={selectLayer}
      onLayerDelete={s.handleDelete}
      onLayerDuplicate={(layer) => { s.setLayersWithHistory((prev) => [...prev, layer]); s.setActiveLayerId(layer.id); }}
      onLayerResized={(id, transform) => s.setLayersWithRef((prev) => prev.map((l) => (l.id === id ? { ...l, transform } : l)))}
      onLayerTransformChange={(id, transform, sizePx) => {
        if (sizePx) s.setResized({ id, sizePx });
        s.setLayersWithHistory((prev) => prev.map((l) => l.id === id ? { ...l, transform: transform as PrintLayer["transform"] } : l));
      }}
      onTextChange={s.handleTextChange}
      onLayerPatch={(id, patch) => s.handleTextChange(id, patch as any)}
      onUndo={s.handleUndo}
      onRedo={s.handleRedo}
      historyTick={s.historyTick}
      hideSides={phonePanelOpen}
      readOnly={isReadOnly}
    />
  );

  // ── Panels ────────────────────────────────────────────────────────────

  // The list of layers floats over the canvas; the other tools have a column.
  const tool = s.activeTab === "layers" ? null : s.activeTab;
  const toolWidth = isWide ? 280 : 248;
  const toolPanel = (
    <motion.div
      initial={false}
      animate={{ width: tool ? toolWidth : 0 }}
      transition={{ duration: DURATION.base, ease: EASE_OUT }}
      className={cn("h-full overflow-hidden bg-card", tool && "border-r border-border")}
    >
      {tool && (
        <div className="flex h-full flex-col" style={{ width: toolWidth }}>
          <h2 className="shrink-0 px-4 pb-2 pt-4 text-base font-semibold">{tabLabel(tool)}</h2>
          <div className="min-h-0 flex-1 overflow-y-auto">{panelContent(tool)}</div>
        </div>
      )}
    </motion.div>
  );

  const sidePanel = showLayer ? (
    <section aria-label={layerTitle(showLayer)}>
      <div className="flex items-center pl-4 pr-2 pt-2">
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{layerTitle(showLayer)}</h2>
        {layerActions(showLayer)}
      </div>
      <div className="pt-2">{layerSettings(showLayer)}</div>
    </section>
  ) : (
    <section data-tour="price" aria-label={t("common.qtyPrice")} className="pt-4">{options}</section>
  );

  const sheet = { editorHeight: area.height, fill: layout === "sideways" };
  let dock: React.ReactNode;
  if (optionsOpen) {
    dock = <MobileSheet key="options" {...sheet} autoFocus={sizeRequest === 0} title={t("common.qtyPrice")} onClose={() => setOptionsOpen(false)}>{options}</MobileSheet>;
  } else if (s.activeTab) {
    dock = <MobileSheet key={s.activeTab} {...sheet} autoFocus title={tabLabel(s.activeTab)} onClose={() => s.setActiveTab(null)}>{panelContent(s.activeTab)}</MobileSheet>;
  } else if (showLayer) {
    dock = <MobileSheet key="layer" {...sheet} fit hideDone title={layerTitle(showLayer)} actions={layerActions(showLayer)} onClose={() => s.setActiveLayerId(null)}>{layerSettings(showLayer)}</MobileSheet>;
  } else {
    dock = (
      <>
        <div className={cn("shrink-0 border-border", layout === "sideways" ? "border-b" : "border-t")}>
          <EditorTools orientation="bar" activeTab={null} onTabChange={openTab} />
        </div>
        {layout === "sideways" && <div className="min-h-0 flex-1 overflow-y-auto pt-3">{options}</div>}
      </>
    );
  }

  return createPortal(
    <>
      <CustomizerLayout
        layout={layout}
        area={area}
        productName={product.name}
        onClose={handleClose}
        mode={mode}
        onModeChange={changeMode}
        history={isReadOnly ? undefined : { canUndo: s.canUndo, canRedo: s.canRedo, onUndo: s.handleUndo, onRedo: s.handleRedo }}
        onShare={() => void openShare()}
        shareLabel={isSharedSession ? tShare("accessTitle") : tShare("title")}
        onHelp={startTour}
        rail={<EditorTools orientation="rail" activeTab={tool} onTabChange={openTab} />}
        toolPanel={toolPanel}
        sidePanel={sidePanel}
        dock={dock}
        buyBar={buyBar}
        addingToCart={s.addingToCart}
        removingBg={s.removingBg}
        onCancelRemoveBg={() => { cancelRemoveBg(); s.setRemovingBg(false); }}
        canvas={
          <>
            <div data-tour="canvas" className={mode === "preview" ? "hidden" : "min-h-0 flex-1 p-3 xl:p-6"}>{canvas}</div>
            {mode === "edit" && !phonePanelOpen && (
              <>
                <LayersButton count={s.layers.length} open={s.activeTab === "layers"} onOpenChange={(open) => openTab(open ? "layers" : null)}>
                  {isDesktop && panelContent("layers")}
                </LayersButton>
                {/* From 640 px the header has room for it. */}
                <Button type="button" variant="outline" size="icon" className="absolute bottom-3 left-3 z-20 rounded-full bg-card shadow-md sm:hidden" aria-label={t("tour.replay")} onClick={startTour}>
                  <HelpCircle className="size-4" aria-hidden="true" />
                </Button>
              </>
            )}
            {mode === "preview" && (
              <div className="flex min-h-0 flex-1 justify-center overflow-y-auto p-4 lg:p-8">
                <PreviewGrid
                  mockups={s.mockups}
                  layers={s.layers}
                  printZones={printZones}
                  productImages={productImages}
                  productName={product.name}
                  colorName={s.selectedColor}
                  onBackToDesign={() => changeMode("edit")}
                />
              </div>
            )}
          </>
        }
      />

      <CustomizerTour open={tourOpen} onClose={closeTour} />

      {/* PaywallModal — shown when unauthenticated user clicks an AI feature */}
      <PaywallModal open={paywallOpen} onClose={() => setPaywallOpen(false)} onAuthSuccess={onAuthSuccess} />
      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent showCloseButton={false} className="gap-5 p-5">
          <DialogHeader>
            <DialogTitle>{t("leave.title")}</DialogTitle>
            <DialogDescription>{t(leaveText)}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" onClick={onClose}>{t("leave.go")}</Button>
            <Button type="button" onClick={() => setLeaveOpen(false)}>{t("leave.stay")}</Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="bottom-0 left-0 top-auto max-h-[92svh] max-w-none translate-x-0 translate-y-0 gap-5 overflow-y-auto rounded-b-none rounded-t-2xl p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
          <DialogHeader className="pr-8">
            <DialogTitle>{isSharedSession ? tShare("accessTitle") : tShare("title")}</DialogTitle>
            <DialogDescription className="sr-only">{tShare("viewHint")}</DialogDescription>
          </DialogHeader>

          {(!isSharedSession || (canEditShare && isAuthenticated)) && (
            <div className="space-y-4">
              {shareUrl ? (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <Input value={shareUrl} readOnly aria-label={tShare("title")} onFocus={(e) => e.target.select()} className="min-w-0 flex-1" />
                    <Button type="button" variant="primary" className="shrink-0" onClick={() => void copyShareUrl()}>
                      {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                      {copied ? tShare("copied") : tShare("copy")}
                    </Button>
                  </div>
                  {typeof navigator !== "undefined" && "share" in navigator && (
                    <Button type="button" variant="outline" className="w-full" onClick={nativeShare}>
                      <Share2 className="size-4" aria-hidden="true" /> {tShare("send")}
                    </Button>
                  )}
                </div>
              ) : (
                <div className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground" role="status">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" /> {tShare("creating")}
                </div>
              )}

              <fieldset disabled={shareLoading} className="space-y-2">
                <legend className="mb-2 text-sm font-medium">{tShare("accessLabel")}</legend>
                {(["comment", "edit"] as const).map((access) => (
                  <label key={access} className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-card border p-3 transition-colors duration-fast has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${shareAccess === access ? "border-primary bg-primary/5" : "border-border"}`}>
                    <input type="radio" name="share-access" className="peer sr-only" checked={shareAccess === access} onChange={() => changeAccess(access)} />
                    <span className="size-5 shrink-0 rounded-full border border-input bg-background transition-[border-width,border-color] duration-fast peer-checked:border-[6px] peer-checked:border-primary" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{tShare(access === "edit" ? "edit" : "view")}</span>
                      <span className="block text-sm text-muted-foreground">{tShare(access === "edit" ? "editHint" : "viewHint")}</span>
                    </span>
                  </label>
                ))}
              </fieldset>

              {shareUrl && (
                <button type="button" onClick={() => void updateShare()} disabled={shareLoading}
                  className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {shareLoading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />} {tShare("update")}
                </button>
              )}
            </div>
          )}

          {isSharedSession && (
            <div className="space-y-3 border-t border-border pt-4">
              <p className="text-sm font-medium">{tShare("comments")}</p>
              <div className="max-h-44 space-y-2 overflow-y-auto">
                {comments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{tShare("noComments")}</p>
                ) : comments.map((comment) => (
                  <div key={comment.id} className="rounded-lg border border-border bg-muted/30 p-3">
                    <p className="text-xs font-medium text-muted-foreground">{comment.author_label}</p>
                    <p className="text-sm">{comment.body}</p>
                  </div>
                ))}
              </div>
              {canCommentShare ? (
                <div className="space-y-2">
                  <Textarea value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} placeholder={tShare("addComment")} aria-label={tShare("addComment")} />
                  <Button type="button" onClick={postComment} disabled={commentLoading || !commentDraft.trim()}>
                    {commentLoading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <MessageSquare className="size-4" aria-hidden="true" />} {tShare("sendComment")}
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{tShare("commentsOff")}</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
      <AuthModal
        open={shareAuthOpen}
        onClose={() => setShareAuthOpen(false)}
        initialScreen="login"
        onAuthSuccess={() => {
          setShareAuthOpen(false);
          onAuthSuccess?.();
          // Signed in from the share button: carry on and create the link.
          if (!isSharedSession) { setShareOpen(true); void saveShare(shareAccess).then((url) => copyShareUrl(url ?? "")); }
          else setShareOpen(true);
        }}
      />
    </>,
    document.body
  );
}
