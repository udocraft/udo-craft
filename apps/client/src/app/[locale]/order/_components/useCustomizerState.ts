"use client";

import { useTranslations } from "next-intl";

import { useState, useEffect, useRef, useCallback } from "react";
import { useCustomizer, discountPctForQty, nextDiscountTier, printLayerUnitCents, type PrintLayer, type SidebarTabId } from "@udo/shared";
import type { Product, PrintZonesMap, Material, ProductColorVariant } from "@udo/shared";
import { type PrintTypePricingRow } from "@/components/LayersPanel";
import { toast } from "sonner";
import { useLayerHandlers } from "./useLayerHandlers";
import type { CartItem } from "./Customizer";
import { useCustomizerDraft } from "./useCustomizerDraft";
import type { CustomizerSharePayload } from "../_lib/customizerShare";
import { hydrateSharePayload } from "../_lib/customizerShare";
import { INK_BLACK, readableInk } from "@/lib/canvas-colors";
import { LayerHistory } from "../_lib/layerHistory";
import { closestPrintSize, repairPrintSizes, sizesForType } from "../_lib/printSize";
import { linesFromPick, pickFromLines, togglePickColor, totalQuantity, type VariantLine, type VariantPick } from "../_lib/variantPick";
import { composeMockup } from "../_lib/mockups";
import { layersToUpload, uploadFiles, uploadLayers } from "../_lib/uploads";
import { dataUrlToFile } from "../_lib/dataUrlToFile";
import { garmentSides, sidePhoto } from "@/lib/garment-image";

interface ProductWithConfig extends Product {
  size_chart_id?: string | null;
  print_area_ids?: string[];
}

interface UseCustomizerStateProps {
  product: ProductWithConfig;
  printZones: PrintZonesMap;
  materials: Material[];
  variants: ProductColorVariant[];
  /** One item per size and colour of the design. */
  onAdd: (items: CartItem[]) => void;
  initialSize?: string;
  initialColor?: string;
  /** The design being edited: its lines in the cart. */
  editItems?: CartItem[];
  initialSharePayload?: CustomizerSharePayload;
}

export function useCustomizerState({
  product,
  printZones,
  materials,
  variants,
  onAdd,
  initialSize,
  initialColor,
  editItems,
  initialSharePayload,
}: UseCustomizerStateProps) {
  const t = useTranslations("editor");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const capturePrintsRef = useRef<(() => string) | null>(null);
  const canvasSaveRef = useRef<(() => string) | null>(null);
  const fabricCanvasRef = useRef<import("fabric").fabric.Canvas | null>(null);
  const [activeTab, setActiveTab] = useState<SidebarTabId | null>(null);
  const [mounted, setMounted] = useState(false);

  // ── Undo/redo history ─────────────────────────────────────────────────
  const history = useRef(new LayerHistory()).current;
  const [historyState, setHistoryState] = useState({ canUndo: false, canRedo: false });
  /** Goes up on undo and redo, so the canvas knows to move its objects. */
  const [historyTick, setHistoryTick] = useState(0);

  const {
    layers,
    setLayers,
    activeLayerId,
    setActiveLayerId,
    mockups,
    setMockups,
    layersRef,
    captureRef,
    setLayersWithRef,
    addLayer: addLayerFromHook,
    addTextLayer: addTextLayerFromHook,
    resolveLayerPrice: resolveLayerPriceFromHook,
  } = useCustomizer({ uploadUrl: "/api/upload", uploadResponseKey: "urls[0]" });

  void setLayers;

  const defaultColor = variants[0]
    ? (materials.find((m) => m.id === variants[0].material_id)?.name ?? "black")
    : "black";

  // ── Draft persistence ─────────────────────────────────────────────────
  const { loadDraft, saveDraft, clearDraft } = useCustomizerDraft(product.id);
  // A design from the cart is edited as it is there; the draft belongs to the next, unfinished one.
  const editing = useRef(editItems && editItems.length > 0 ? editItems : null).current;
  const draft = useRef(editing ? null : loadDraft()).current; // load once synchronously before state init
  const sharedDraft = useRef(!editing && initialSharePayload ? hydrateSharePayload(initialSharePayload) : null).current;
  const saved = sharedDraft ?? draft;
  const designGroupId = useRef(editing?.[0].designGroupId ?? crypto.randomUUID()).current;

  const [selectedSize, setSelectedSize] = useState(editing?.[0].size ?? initialSize ?? saved?.selectedSize ?? "");
  const variantOf = (color: string | undefined) =>
    variants.find((v) => materials.find((m) => m.id === v.material_id)?.name === color);
  const wantedColor = editing?.[0].color ?? initialColor ?? saved?.selectedColor;
  /** The colour on the canvas. With several colours chosen it is one of them. */
  const [selectedColor, setSelectedColor] = useState(
    // A colour that is no longer sold must not stay in the order under another photo.
    wantedColor && (variants.length === 0 || variantOf(wantedColor)) ? wantedColor : defaultColor,
  );
  const [selectedVariant, setSelectedVariant] = useState(variantOf(wantedColor) ?? variants[0] ?? null);
  const [singleQuantity, setSingleQuantity] = useState(editing?.[0].quantity ?? saved?.quantity ?? 1);

  // ── Several sizes and colours of one design ───────────────────────────
  const sizes = Array.isArray(product.available_sizes) ? (product.available_sizes as string[]) : [];
  const initialPick = useRef<VariantPick | null>(
    editing ? (editing.length > 1 ? pickFromLines(editing) : null) : saved?.pick ?? null,
  ).current;
  const [multi, setMulti] = useState(initialPick !== null);
  const [pick, setPick] = useState<VariantPick>(initialPick ?? { colors: [], quantities: {} });
  const lines: VariantLine[] = multi
    ? linesFromPick(pick, sizes)
    : [{ color: selectedColor, size: selectedSize, quantity: singleQuantity }];
  /** Units of the whole design: every size and colour counts towards the discount. */
  const quantity = totalQuantity(lines);
  const tierQuantity = Math.max(1, quantity);

  const showColor = (color: string) => {
    setSelectedColor(color);
    setSelectedVariant(variantOf(color) ?? variants[0] ?? null);
  };
  const toggleMulti = () => {
    if (!multi) {
      // Back to what was entered before, unless the single choice was changed meanwhile.
      const before = linesFromPick(pick, sizes);
      const same = before.some((l) => l.color === selectedColor && l.size === selectedSize && l.quantity === singleQuantity);
      if (!same) setPick(pickFromLines([{ color: selectedColor, size: selectedSize, quantity: selectedSize || sizes.length === 0 ? singleQuantity : 0 }]));
    } else {
      const first = lines.find((l) => l.color === selectedColor) ?? lines[0];
      if (first) {
        showColor(first.color);
        setSelectedSize(first.size);
        setSingleQuantity(first.quantity);
      }
    }
    setMulti(!multi);
  };
  const togglePickedColor = (color: string) => {
    const next = togglePickColor(pick, color);
    setPick(next);
    if (next.colors.includes(color)) showColor(color);
    else if (color === selectedColor) showColor(next.colors[0]);
  };
  const [activeSide, setActiveSide] = useState<string>(() => {
    if (saved?.activeSide) return saved.activeSide;
    const imgs = (variants[0]?.images && Object.keys(variants[0].images).length > 0
      ? variants[0].images : product.images) as Record<string, string> ?? {};
    return (Object.keys(imgs)[0] ?? "front") as string;
  });
  const [offsetTopMm, setOffsetTopMm] = useState(0);
  const [itemNote, setItemNote] = useState(editing?.[0].itemNote ?? saved?.itemNote ?? "");
  const [printPricing, setPrintPricing] = useState<PrintTypePricingRow[]>([]);
  /** The last layer resized by hand and its longer side on the canvas. */
  const [resized, setResized] = useState<{ id: string; sizePx: number } | null>(null);
  const [removingBg, setRemovingBg] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);

  const [pricingFailed, setPricingFailed] = useState(false);
  const loadPrintPricing = useCallback(async () => {
    setPricingFailed(false);
    try {
      const rows = await fetch("/api/print-type-pricing").then((r) => r.json());
      if (!Array.isArray(rows) || rows.length === 0) throw new Error("No print prices");
      setPrintPricing(rows);
    } catch {
      setPricingFailed(true);
    }
  }, []);
  useEffect(() => { void loadPrintPricing(); }, [loadPrintPricing]);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (editing) {
      setLayersWithRef(editing[0].layers ?? []);
    } else if (sharedDraft?.layers && sharedDraft.layers.length > 0) {
      setLayersWithRef(sharedDraft.layers);
    } else if (draft?.layers && draft.layers.length > 0) {
      // Restore draft layers (only uploaded images + text layers survive reload)
      setLayersWithRef(draft.layers);
      toast.info(t("state.restored"), { duration: 3000 });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const prev = document.body.style.overflow;
    window.scrollTo({ top: 0, behavior: "auto" });
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [mounted]);

  useEffect(() => {
    const images = selectedVariant?.images && Object.keys(selectedVariant.images).length > 0
      ? selectedVariant.images : product.images ?? {};
    const keys = Object.keys(images).filter((key) => (images as Record<string, string>)[key]);
    if (keys.length > 0 && !(images as Record<string, string>)[activeSide] && !printZones[activeSide]) setActiveSide(keys[0]);
  }, [selectedVariant, product.images, activeSide, printZones]);

  // Derived pricing values
  // Same rules as the server (packages/shared/src/orders.ts), so the cart total is what gets stored.
  const discountPct = discountPctForQty(product.discount_grid, tierQuantity);
  const nextDiscount = nextDiscountTier(product.discount_grid, quantity);
  const unitPrice = product.base_price_cents / 100;
  const discounted = Math.round(product.base_price_cents * (1 - discountPct / 100)) / 100;
  const resolveLayerPrice = (layer: PrintLayer): number =>
    resolveLayerPriceFromHook(layer, tierQuantity, printPricing);
  const printCostPerUnit = layers.reduce((sum, layer) => sum + resolveLayerPrice(layer) / 100, 0);
  const total = (discounted + printCostPerUnit) * quantity;
  const requiresGarmentSize = !multi && sizes.length > 0;
  const hasIncompletePrintSizes = layers.some((layer) => !layer.sizeLabel);

  // ── History-aware setLayersWithRef ────────────────────────────────────
  const syncHistory = useCallback(() => {
    setHistoryState({ canUndo: history.canUndo, canRedo: history.canRedo });
  }, [history]);

  const recordHistory = useCallback(() => {
    history.record(layersRef.current);
    syncHistory();
  }, [history, layersRef, syncHistory]);

  const setLayersWithHistory = useCallback((updater: PrintLayer[] | ((prev: PrintLayer[]) => PrintLayer[])) => {
    recordHistory();
    setLayersWithRef(updater);
  }, [recordHistory, setLayersWithRef]);

  const applyHistory = useCallback((layersAfter: PrintLayer[] | null) => {
    if (!layersAfter) return;
    setLayersWithRef(layersAfter);
    syncHistory();
    setHistoryTick((n) => n + 1);
  }, [setLayersWithRef, syncHistory]);

  const handleUndo = useCallback(() => applyHistory(history.undo(layersRef.current)), [applyHistory, history, layersRef]);
  const handleRedo = useCallback(() => applyHistory(history.redo(layersRef.current)), [applyHistory, history, layersRef]);

  const addLayer = (file: File) => { recordHistory(); addLayerFromHook(file, activeSide, printPricing); };
  const addLayerFull = (file: File, side: string, pricing: typeof printPricing) =>
    addLayerFromHook(file, side, pricing);
  const addTextLayer = () => { recordHistory(); addTextLayerFromHook(activeSide, printPricing); };

  const layerHandlers = useLayerHandlers({
    activeLayerId, printPricing, quantity: tierQuantity, setActiveLayerId, setLayersWithRef: setLayersWithHistory, layersRef,
  });

  // Resizing a print on the canvas picks the closest print size. Part of the resize itself, so
  // it is not a separate undo step.
  const { handleSizeLabelChange: matchPrintSize } = useLayerHandlers({
    activeLayerId, printPricing, quantity: tierQuantity, setActiveLayerId, setLayersWithRef, layersRef,
  });
  useEffect(() => {
    const layer = resized && layersRef.current.find((l) => l.id === resized.id);
    if (!layer) return;
    const rows = sizesForType(layer.type, printPricing);
    const size = closestPrintSize(rows, resized.sizePx, product.px_to_mm_ratio || 0);
    if (size && size.size_label !== layer.sizeLabel) matchPrintSize(layer.id, size.size_label);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resized]);

  // Prices have arrived: no print stays without a size, or with one that is no longer sold.
  useEffect(() => {
    const repaired = repairPrintSizes(layersRef.current, printPricing, tierQuantity);
    if (repaired !== layersRef.current) setLayersWithRef(repaired);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printPricing]);

  // Paste handler
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) { const f = item.getAsFile(); if (f) { addLayer(f); return; } }
      }
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (text) {
        const svgMatch = text.match(/<svg[\s\S]*<\/svg>/i);
        if (svgMatch) {
          const blob = new Blob([svgMatch[0]], { type: "image/svg+xml" });
          addLayer(new File([blob], "pasted.svg", { type: "image/svg+xml" }));
        } else {
          const id = `text-${Date.now()}-${Math.random().toString(36).slice(2)}`;
          const placeholder = new File([], "text-layer.txt", { type: "text/plain" });
          const minSizeRow = printPricing.filter((r) => r.print_type === "dtf").sort((a, b) => (a.size_min_cm + a.size_max_cm) / 2 - (b.size_min_cm + b.size_max_cm) / 2)[0];
          const layer: PrintLayer = {
            id, file: placeholder, url: "", type: "dtf", side: activeSide, kind: "text", textContent: text, textFont: "Montserrat", textColor: readableInk(INK_BLACK, materials.find((m) => m.id === selectedVariant?.material_id)?.hex_code), textFontSize: 48, sizeLabel: minSizeRow?.size_label, sizeMinCm: minSizeRow?.size_min_cm, sizeMaxCm: minSizeRow?.size_max_cm,
          };
          setLayersWithHistory((prev) => [...prev, layer]);
          setActiveLayerId(id);
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSide, printPricing, materials, selectedVariant]);

  // Auto-capture mockup on side change
  useEffect(() => {
    const timer = setTimeout(() => {
      const dataUrl = captureRef.current?.() ?? "";
      if (dataUrl.startsWith("data:image")) setMockups((prev) => ({ ...prev, [activeSide]: dataUrl }));
    }, 300);
    return () => clearTimeout(timer);
  }, [activeSide]);

  // ── Persist draft on every meaningful state change ────────────────────
  useEffect(() => {
    if (!mounted || editing) return;
    saveDraft({ selectedColor, selectedSize, quantity: singleQuantity, itemNote, activeSide, layers, pick: multi ? pick : undefined });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers, selectedColor, selectedSize, singleQuantity, multi, pick, itemNote, activeSide, mounted]);

  // ── Pictures of the design ────────────────────────────────────────────
  const activeSideRef = useRef(activeSide);
  activeSideRef.current = activeSide;
  const capturing = useRef<Promise<unknown>>(Promise.resolve());

  /** Resolves once the canvas shows exactly the prints of a side, or after four seconds. */
  const sideShown = async (side: string) => {
    const deadline = Date.now() + 4000;
    const wanted = () => layersRef.current.filter((l) => l.side === side).map((l) => l.id).sort().join();
    const shown = () => (fabricCanvasRef.current?.getObjects() ?? [])
      .map((o) => (o as { _layerId?: string })._layerId).filter(Boolean).sort().join();
    while (wanted() !== shown() && Date.now() < deadline) await new Promise((r) => setTimeout(r, 50));
  };

  /** The prints of every printed side, each on a transparent background. */
  const capturePrints = () => {
    const run = async () => {
      const start = activeSideRef.current;
      const sides = [...new Set(layersRef.current.map((l) => l.side))].sort((a, b) => Number(b === start) - Number(a === start));
      const prints: Record<string, string> = {};
      for (const side of sides) {
        if (side !== activeSideRef.current) setActiveSide(side);
        await sideShown(side);
        prints[side] = capturePrintsRef.current?.() ?? "";
      }
      if (activeSideRef.current !== start) setActiveSide(start);
      return prints;
    };
    // One at a time: a capture walks through the sides of the one canvas.
    const next = capturing.current.then(run, run);
    capturing.current = next.catch(() => {});
    return next;
  };

  const mockupsFor = async (color: string, prints: Record<string, string>): Promise<Record<string, string>> => {
    const variant = variantOf(color);
    const photos = garmentSides(product, variant?.images);
    const hex = materials.find((m) => m.id === variant?.material_id)?.hex_code;
    const wanted = Object.keys(prints).length > 0 ? Object.keys(prints) : [photos.front ? "front" : Object.keys(photos)[0] ?? "front"];
    const pictures = await Promise.all(wanted.map(async (side) => [side, await composeMockup(sidePhoto(photos, side), prints[side] ?? "", hex)] as const));
    return Object.fromEntries(pictures.filter(([, url]) => url));
  };

  /** Pictures of all printed sides in the colour on screen, for the preview. */
  const refreshMockups = async () => {
    if (layersRef.current.length === 0) return;
    const pictures = await mockupsFor(selectedColor, await capturePrints());
    setMockups((prev) => ({ ...prev, ...pictures }));
  };

  /** Checkout sends only stored print files, so none may be missing here. */
  const storePrintFiles = async (): Promise<boolean> => {
    const deadline = Date.now() + 3000; // the first upload is usually still on its way
    while (layersToUpload(layersRef.current).length > 0 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200));
    const missing = layersToUpload(layersRef.current);
    if (missing.length === 0) return true;
    const urls = await uploadLayers(missing);
    if (!urls) return false;
    layersRef.current = layersRef.current.map((l) => (urls[l.id] ? { ...l, uploadedUrl: urls[l.id] } : l));
    setLayersWithRef(layersRef.current);
    return true;
  };

  const handleAddToCart = async () => {
    if (addingToCart || quantity === 0) return;
    if (requiresGarmentSize && !selectedSize) { toast.error(t("state.chooseGarmentSize")); return; }
    if (hasIncompletePrintSizes) { toast.error(t("state.choosePrintSizes")); return; }
    setAddingToCart(true);
    try {
      if (!(await storePrintFiles())) { toast.error(t("state.uploadFailed")); return; }
      const colors = [...new Set(lines.map((l) => l.color))];
      const prints = await capturePrints();
      const pictures = await Promise.all(colors.map((color) => mockupsFor(color, prints)));
      const primary = pictures.map((sides) => sides.front ?? Object.values(sides)[0] ?? "");
      const withPicture = primary.flatMap((url, i) => (url ? [i] : []));
      // The order is complete without its picture: the prints and their sizes are sent as data.
      const uploaded = await uploadFiles(withPicture.map((i) => dataUrlToFile(primary[i], "mockup.png")));
      const finalLayers = layersRef.current.map((l) => ({
        ...l,
        priceCents: l.sizeLabel && printPricing.length > 0 ? printLayerUnitCents(l, tierQuantity, printPricing) : l.priceCents,
      }));
      const items = lines.map((line): CartItem => {
        const i = colors.indexOf(line.color);
        return {
          designGroupId,
          productId: product.id,
          productName: product.name,
          productImage: sidePhoto(garmentSides(product, variantOf(line.color)?.images), "front") ?? "",
          productPrice: product.base_price_cents,
          unitPriceCents: Math.round(discounted * 100),
          printCostCents: Math.round(printCostPerUnit * 100),
          quantity: line.quantity,
          size: line.size,
          color: line.color,
          itemNote: itemNote.trim() || undefined,
          layers: finalLayers,
          mockupDataUrl: primary[i] || undefined,
          mockupUploadedUrl: uploaded?.[withPicture.indexOf(i)],
          mockupBackDataUrl: pictures[i].back,
          mockupsMap: layers.length > 0 && Object.keys(pictures[i]).length > 0 ? pictures[i] : undefined,
          offsetTopMm,
          printZone: printZones.front ?? printZones.back ?? null,
        };
      });
      if (!editing) clearDraft();
      onAdd(items);
    } finally {
      setAddingToCart(false);
    }
  };

  return {
    // refs
    fileInputRef, canvasSaveRef, fabricCanvasRef, captureRef, capturePrintsRef, layersRef,
    // state
    mounted, layers, activeLayerId, setActiveLayerId, mockups, setMockups,
    setLayersWithRef, setLayersWithHistory, activeTab, setActiveTab,
    selectedSize, setSelectedSize, selectedColor, setSelectedColor,
    selectedVariant, setSelectedVariant,
    quantity, tierQuantity, singleQuantity, setSingleQuantity,
    multi, toggleMulti, pick, setPick, togglePickedColor, showColor,
    activeSide, setActiveSide, offsetTopMm, setOffsetTopMm,
    itemNote, setItemNote, printPricing, pricingFailed, loadPrintPricing, setResized,
    removingBg, setRemovingBg, addingToCart,
    // derived
    discountPct, nextDiscount, unitPrice, discounted, printCostPerUnit, total,
    // actions
    addLayer, addLayerFull, addTextLayer, handleAddToCart, refreshMockups, clearDraft, ...layerHandlers,
    handleUndo, handleRedo,
    ...historyState,
    historyTick,
  };
}
