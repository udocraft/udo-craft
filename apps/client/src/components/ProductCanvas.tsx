"use client";

import { useLocale, useTranslations } from "next-intl";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { fabric } from "fabric";
import { Product, PrintZonesMap, TEXT_FONTS, type PrintLayer } from "@udo/shared";
import { ImageOff, Shirt } from "lucide-react";
import { garmentImageSources, garmentSides, sidePhoto } from "@/lib/garment-image";
import { BRAND_FALLBACK, CANVAS_HANDLE_FILL, DESTRUCTIVE_FALLBACK, INK_BLACK } from "@/lib/canvas-colors";

const fontStylesheets = new Map<string, Promise<void>>();
const fontFiles = new Map<string, Promise<void>>();

/** Makes a font available to the page; the browser downloads its files once something uses it. */
function addFontStylesheet(fontFamily: string): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  let ready = fontStylesheets.get(fontFamily);
  if (!ready) {
    ready = new Promise<void>((resolve) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontFamily).replace(/%20/g, "+")}:wght@400;700&subset=cyrillic,latin&display=swap`;
      link.onload = () => resolve();
      link.onerror = () => resolve();
      document.head.appendChild(link);
    });
    fontStylesheets.set(fontFamily, ready);
  }
  return ready;
}

/** Waits for the font files, since text drawn earlier stays in a fallback font. Gives up after 3 seconds. */
function ensureFont(fontFamily: string): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  let ready = fontFiles.get(fontFamily);
  if (!ready) {
    // Latin and Cyrillic letters come in separate files; the sample asks for both.
    const files = addFontStylesheet(fontFamily)
      .then(() => Promise.all([400, 700].map((weight) => document.fonts.load(`${weight} 48px '${fontFamily}'`, "Aaбїґ"))))
      .then(() => { (fabric.util as any).clearFabricFontCache(fontFamily); })
      .catch(() => {});
    ready = Promise.race([files, new Promise<void>((resolve) => setTimeout(resolve, 3000))]);
    fontFiles.set(fontFamily, ready);
  }
  return ready;
}

/** Bends text over an arc as long as the text; positive curves arch up, negative ones hang down. */
function curveText(text: fabric.IText, curve: number) {
  const box = text as any;
  const centerX = (text.left ?? 0) + text.getScaledWidth() / 2;
  const centerY = (text.top ?? 0) + text.getScaledHeight() / 2;
  box.path = null;
  box.initDimensions();
  const arc = (Math.min(Math.abs(curve), 340) * Math.PI) / 180;
  const radius = Math.max(text.fontSize ?? 48, (box.calcTextWidth() + 2) / arc);
  const x = radius * Math.sin(arc / 2);
  const y = radius * Math.cos(arc / 2) * (curve > 0 ? -1 : 1);
  box.path = new fabric.Path(`M ${-x} ${y} A ${radius} ${radius} 0 ${arc > Math.PI ? 1 : 0} ${curve > 0 ? 1 : 0} ${x} ${y}`, { visible: false });
  box.setPathInfo();
  box.initDimensions();
  text.set({ left: centerX - text.getScaledWidth() / 2, top: centerY - text.getScaledHeight() / 2, dirty: true });
  text.setCoords();
}

/** Widest a text block grows before it wraps. */
const TEXT_MAX_WIDTH = 400;

/**
 * Fits the box to its text, keeping the centre. A box wider than its text would count as part of
 * the print, so a "10 cm" print would come out much smaller.
 */
function hugText(box: fabric.Textbox) {
  const center = (box.left ?? 0) + box.getScaledWidth() / 2;
  box.set("width", TEXT_MAX_WIDTH);
  (box as any).initDimensions();
  const width = Math.min(TEXT_MAX_WIDTH, Math.ceil((box as any).calcTextWidth()) + 2);
  box.set("width", width);
  (box as any).initDimensions();
  box.set("left", center - box.getScaledWidth() / 2);
  (box as any)._hugWidth = box.width;
  box.setCoords();
}

interface ProductCanvasProps {
  product: Product;
  printZones: PrintZonesMap;
  layers: PrintLayer[];
  activeSide: string;
  onSideChange?: (side: string) => void;
  variantImages?: Record<string, string>;
  color?: string;
  onSave: (dataUrl: string, side: string, offsetTopMm: number) => void;
  onOffsetChange?: (mm: number) => void;
  saveRef?: React.MutableRefObject<(() => string) | null>;
  captureRef?: React.MutableRefObject<(() => string) | null>;
  /** The prints of the side on screen without the garment, on a transparent background. */
  capturePrintsRef?: React.MutableRefObject<(() => string) | null>;
  /** Fills the canvas when the garment has no photo, so prints are seen on the right colour. */
  garmentColor?: string;
  fabricCanvasRef?: React.MutableRefObject<import("fabric").fabric.Canvas | null>;
  activeLayerId?: string | null;
  onLayerSelect?: (layerId: string | null) => void;
  onLayerDelete?: (layerId: string) => void;
  onLayerDuplicate?: (layer: PrintLayer) => void;
  /** `sizePx` is the longer side in design units, given only when the layer was resized by hand. */
  onLayerTransformChange?: (layerId: string, transform: NonNullable<PrintLayer["transform"]>, sizePx?: number) => void;
  /** A new print size resized the layer; part of that change, not an undo step of its own. */
  onLayerResized?: (layerId: string, transform: NonNullable<PrintLayer["transform"]>) => void;
  onTextChange?: (layerId: string, textContent: string) => void;
  onLayerPatch?: (layerId: string, patch: Partial<PrintLayer>) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  /** Goes up on every undo or redo: positions are then re-applied from the layers. */
  historyTick?: number;
  /** Hides the side switch while a phone panel needs the height. */
  hideSides?: boolean;
  readOnly?: boolean;
}

/** Design space: layer and print-zone coordinates and the exported mockup are all in 520 px units. */
const CANVAS_SIZE = 520;
/** Largest on-screen size; the photo behind it is 1200 px wide. */
const MAX_DISPLAY_SIZE = 880;

export default function ProductCanvas({
  product,
  printZones,
  layers,
  activeSide,
  onSideChange,
  variantImages,
  onSave,
  saveRef,
  captureRef,
  capturePrintsRef,
  garmentColor,
  fabricCanvasRef,
  activeLayerId,
  onLayerSelect,
  onLayerDelete,
  onLayerDuplicate,
  onLayerTransformChange,
  onLayerResized,
  onTextChange,
  onLayerPatch,
  onUndo,
  onRedo,
  historyTick = 0,
  hideSides = false,
  readOnly = false,
}: ProductCanvasProps) {
  const t = useTranslations("editor");
  const locale = useLocale();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fabricRef = useRef<fabric.Canvas | null>(null);
  const overlayRef = useRef<fabric.Rect | null>(null);
  const [canvasSize, setCanvasSize] = useState(CANVAS_SIZE);
  const [hasObjects, setHasObjects] = useState(false);
  const [photo, setPhoto] = useState<"loading" | "ready" | "missing" | "failed">("loading");
  const [photoAttempt, setPhotoAttempt] = useState(0);
  const [canvasHovered, setCanvasHovered] = useState(false);
  const loadingIds = useRef<Set<string>>(new Set());
  const layerTransforms = useRef<Record<string, { left: number; top: number; scaleX: number; scaleY: number; angle: number; flipX: boolean }>>({});
  const initialTransforms = useRef<Record<string, NonNullable<PrintLayer["transform"]>>>({});
  const backgroundUrlRef = useRef<string | null>(null);
  const layerSizeSignatureRef = useRef<Record<string, string>>({});
  if (Object.keys(layerTransforms.current).length === 0) {
    for (const layer of layers) {
      if (layer.transform) layerTransforms.current[layer.id] = { ...layer.transform };
    }
  }
  const activeLayerIdRef = useRef<string | null>(activeLayerId ?? null);
  useEffect(() => { activeLayerIdRef.current = activeLayerId ?? null; }, [activeLayerId]);
  const layersRef = useRef<PrintLayer[]>(layers);
  useEffect(() => { layersRef.current = layers; }, [layers]);
  // Stable refs for callbacks — avoids canvas reinit when parent re-renders
  const onLayerSelectRef = useRef(onLayerSelect);
  useEffect(() => { onLayerSelectRef.current = onLayerSelect; }, [onLayerSelect]);
  const onLayerTransformChangeRef = useRef(onLayerTransformChange);
  useEffect(() => { onLayerTransformChangeRef.current = onLayerTransformChange; }, [onLayerTransformChange]);
  const onLayerResizedRef = useRef(onLayerResized);
  useEffect(() => { onLayerResizedRef.current = onLayerResized; }, [onLayerResized]);
  const onLayerDeleteRef = useRef(onLayerDelete);
  useEffect(() => { onLayerDeleteRef.current = onLayerDelete; }, [onLayerDelete]);
  const onLayerDuplicateRef = useRef(onLayerDuplicate);
  useEffect(() => { onLayerDuplicateRef.current = onLayerDuplicate; }, [onLayerDuplicate]);
  const onTextChangeRef = useRef(onTextChange);
  useEffect(() => { onTextChangeRef.current = onTextChange; }, [onTextChange]);
  const onLayerPatchRef = useRef(onLayerPatch);
  useEffect(() => { onLayerPatchRef.current = onLayerPatch; }, [onLayerPatch]);
  const onUndoRef = useRef(onUndo);
  useEffect(() => { onUndoRef.current = onUndo; }, [onUndo]);
  const onRedoRef = useRef(onRedo);
  useEffect(() => { onRedoRef.current = onRedo; }, [onRedo]);

  // Fit the square into whatever room the layout gives it, in both directions.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const size = Math.floor(Math.min(el.clientWidth, el.clientHeight, MAX_DISPLAY_SIZE));
      if (size > 0) setCanvasSize(size); // 0 while the preview hides the canvas
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [canvasReady, setCanvasReady] = useState(false);

  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = new fabric.Canvas(canvasRef.current, {
      width: CANVAS_SIZE,
      height: CANVAS_SIZE,
      preserveObjectStacking: true,
      selection: !readOnly,
    });
    // Fabric.js does not read CSS variables natively — read at runtime
    const primary = typeof document !== "undefined" ? getComputedStyle(document.documentElement).getPropertyValue("--color-primary").trim() || BRAND_FALLBACK : BRAND_FALLBACK;
    fabric.Object.prototype.set({
      cornerColor: CANVAS_HANDLE_FILL,
      cornerStrokeColor: primary,
      cornerSize: 12,
      // Missing from the type definitions: finger-sized handles on touch screens.
      ...({ touchCornerSize: 36 } as Partial<fabric.Object>),
      cornerStyle: "circle",
      borderColor: primary,
      borderScaleFactor: 1.5,
      transparentCorners: false,
      padding: 6,
      lockUniScaling: true,
      centeredRotation: true,
      centeredScaling: false,
      snapAngle: 0,
    });
    fabric.Object.prototype.setControlsVisibility({ ml: false, mr: false, mt: false, mb: false });
    canvas.on("selection:created", (e) => { if (!readOnly) onLayerSelectRef.current?.((e as any).selected?.[0]?._layerId ?? null); });
    canvas.on("selection:updated", (e) => { if (!readOnly) onLayerSelectRef.current?.((e as any).selected?.[0]?._layerId ?? null); });
    canvas.on("selection:cleared", () => { if (!readOnly) onLayerSelectRef.current?.(null); });
    const saveTransform = (e: any) => {
      const obj = e.target;
      if (!obj || !(obj as any)._isLayer) return;
      const scaled = String(e.transform?.action ?? "").startsWith("scale");
      if (scaled) (obj as any)._userScaled = true;
      const id = (obj as any)._layerId as string;
      const transform = {
        left: obj.left ?? 0,
        top: obj.top ?? 0,
        scaleX: obj.scaleX ?? 1,
        scaleY: obj.scaleY ?? 1,
        angle: obj.angle ?? 0,
        flipX: obj.flipX ?? false,
      };
      layerTransforms.current[id] = transform;
      onLayerTransformChangeRef.current?.(id, transform, scaled ? Math.max(obj.getScaledWidth(), obj.getScaledHeight()) : undefined);

      // Only a width set by hand is kept; otherwise the box goes on following its text.
      if ((obj as any)._isText && obj instanceof fabric.Textbox && obj.width !== (obj as any)._hugWidth) {
        onLayerPatchRef.current?.(id, {
          textBoxWidth: obj.width,
          textBoxHeight: obj.height,
        });
      }
    };
    canvas.on("object:modified", saveTransform);

    // ── Snap-to-center guide lines ───────────────────────────────────────
    const snapColor = typeof document !== "undefined"
      ? getComputedStyle(document.documentElement).getPropertyValue("--color-destructive").trim() || DESTRUCTIVE_FALLBACK
      : DESTRUCTIVE_FALLBACK;
    const vLine = new fabric.Line([CANVAS_SIZE / 2, 0, CANVAS_SIZE / 2, CANVAS_SIZE], {
      stroke: snapColor, strokeWidth: 1, selectable: false, evented: false,
      visible: false, strokeDashArray: [4, 4],
    });
    const hLine = new fabric.Line([0, CANVAS_SIZE / 2, CANVAS_SIZE, CANVAS_SIZE / 2], {
      stroke: snapColor, strokeWidth: 1, selectable: false, evented: false,
      visible: false, strokeDashArray: [4, 4],
    });
    canvas.add(vLine);
    canvas.add(hLine);
    const vLineRef = { current: vLine };
    const hLineRef = { current: hLine };

    canvas.on("object:moving", (e) => {
      const obj = e.target;
      // The position is saved once, on object:modified, so one drag is one undo step.
      // Snap logic
      if (!obj || !(obj as any)._isLayer) return;
      const SNAP = 10;
      const cx = CANVAS_SIZE / 2;
      const cy = CANVAS_SIZE / 2;
      const objCx = (obj.left ?? 0) + obj.getScaledWidth() / 2;
      const objCy = (obj.top ?? 0) + obj.getScaledHeight() / 2;
      const snapH = Math.abs(objCx - cx) < SNAP;
      const snapV = Math.abs(objCy - cy) < SNAP;
      if (snapH) obj.set({ left: cx - obj.getScaledWidth() / 2 });
      if (snapV) obj.set({ top: cy - obj.getScaledHeight() / 2 });
      vLineRef.current.set({ visible: snapH });
      hLineRef.current.set({ visible: snapV });
      canvas.renderAll();
    });

    canvas.on("object:modified", () => {
      vLineRef.current.set({ visible: false });
      hLineRef.current.set({ visible: false });
      canvas.renderAll();
    });

    // ── 90° angle snapping while rotating ───────────────────────────────
    canvas.on("object:rotating", (e) => {
      const obj = e.target;
      if (!obj || !(obj as any)._isLayer) return;
      const SNAP_DEG = 90;
      const SNAP_THRESHOLD = 8;
      const raw = obj.angle ?? 0;
      const normalized = ((raw % 360) + 360) % 360;
      const nearest = Math.round(normalized / SNAP_DEG) * SNAP_DEG;
      if (Math.abs(normalized - nearest) < SNAP_THRESHOLD) {
        obj.set({ angle: nearest % 360 });
        obj.setCoords();
      }
    });
    canvas.on("mouse:dblclick", (e) => {
      const obj = e.target;
      if (!obj || !(obj as any)._isText) return;
      const textObj = obj as fabric.IText;
      if (typeof textObj.enterEditing === "function") {
        textObj.enterEditing();
        canvas.renderAll();
      }
    });

    // IText inline editing → sync text content back to layer state
    canvas.on("text:changed", (e: any) => {
      const obj = e.target;
      if (!obj || !(obj as any)._isText) return;
      const layerId = (obj as any)._layerId as string;
      if (!layerId) return;
      // Sync the new text content to React state
      const newText = (obj as fabric.IText).text ?? "";
      if (obj instanceof fabric.Textbox && (obj as any)._hugWidth) hugText(obj);
      else if ((obj as any)._textCurve) curveText(obj as fabric.IText, (obj as any)._textCurve);
      onTextChangeRef.current?.(layerId, newText);
    });

    // Mobile double-tap detection
    let lastTap = 0;
    let lastTapTarget: fabric.Object | null = null;
    const canvasEl = canvas.getElement();
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const now = Date.now();
      const obj = canvas.getActiveObject();
      if (now - lastTap < 300 && obj && obj === lastTapTarget && (obj as any)._isText) {
        e.preventDefault();
        const textObj = obj as fabric.IText;
        if (typeof textObj.enterEditing === "function") {
          textObj.enterEditing();
          canvas.renderAll();
        }
      }
      lastTap = now;
      lastTapTarget = obj ?? null;
    };
    canvasEl.addEventListener("touchstart", handleTouchStart, { passive: false });

    fabricRef.current = canvas;
    if (fabricCanvasRef) fabricCanvasRef.current = canvas;
    backgroundUrlRef.current = null;
    setCanvasReady(true);
    return () => {
      canvasEl.removeEventListener("touchstart", handleTouchStart);
      canvas.dispose();
      fabricRef.current = null;
      if (fabricCanvasRef) fabricCanvasRef.current = null;
      setCanvasReady(false);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || !canvasReady) return;
    canvas.setDimensions({ width: canvasSize, height: canvasSize });
    canvas.setZoom(canvasSize / CANVAS_SIZE);
    canvas.calcOffset();
    canvas.renderAll();
  }, [canvasReady, canvasSize]);

  useEffect(() => {
    TEXT_FONTS.forEach((font) => void addFontStylesheet(font.id));
  }, []);

  useEffect(() => {
    if (!canvasReady) return;
    const canvas = fabricRef.current;
    if (!canvas) return;
    const imgUrl = sidePhoto(garmentSides(product, variantImages), activeSide);
    if (!imgUrl) {
      setPhoto("missing");
      return;
    }
    if (backgroundUrlRef.current === imgUrl) {
      setPhoto("ready");
      return;
    }
    let cancelled = false;
    setPhoto("loading");
    const sources = garmentImageSources(imgUrl);
    const load = (index: number) => {
      const htmlImage = new Image();
      htmlImage.crossOrigin = "anonymous";
      htmlImage.decoding = "async";
      htmlImage.onload = () => {
        if (cancelled || !fabricRef.current) return;
        const fi = new fabric.Image(htmlImage);
        const scale = Math.min(CANVAS_SIZE / (fi.width || CANVAS_SIZE), CANVAS_SIZE / (fi.height || CANVAS_SIZE));
        fi.set({ left: 0, top: 0, selectable: false, evented: false, scaleX: scale, scaleY: scale });
        backgroundUrlRef.current = imgUrl;
        fabricRef.current.setBackgroundImage(fi, () => {
          if (cancelled || !fabricRef.current) return;
          try { fabricRef.current.renderAll(); } catch {}
          setPhoto("ready");
        });
      };
      htmlImage.onerror = () => {
        if (cancelled) return;
        if (index + 1 < sources.length) { load(index + 1); return; }
        // Never leave the previous side's photo behind the wrong label.
        const canvas = fabricRef.current;
        if (canvas) canvas.setBackgroundImage(null as unknown as fabric.Image, () => canvas.renderAll());
        backgroundUrlRef.current = null;
        setPhoto("failed");
      };
      htmlImage.src = sources[index];
    };
    load(0);
    return () => { cancelled = true; };
  }, [canvasReady, product, activeSide, variantImages, photoAttempt]);

  /** Ready-made texts only say how far above or below the middle each line goes. */
  const isUnplaced = (transform: NonNullable<PrintLayer["transform"]>) =>
    transform.left === 0 && transform.scaleX === 1 && !transform.angle;

  const getLayerSizeSignature = (layer: PrintLayer) => `${layer.sizeLabel ?? ""}:${layer.sizeMinCm ?? ""}:${layer.sizeMaxCm ?? ""}`;

  const getPrintZone = (side: string) => {
    const exact = printZones[side];
    if (exact) return exact;
    if (side === "back") return printZones.back ?? printZones.front ?? null;
    return printZones.front ?? printZones.back ?? null;
  };

  const syncLayerSizing = (obj: fabric.Object, layer: PrintLayer) => {
    const signature = getLayerSizeSignature(layer);
    if (!layer.sizeLabel) {
      delete layerSizeSignatureRef.current[layer.id];
      return;
    }
    const previous = layerSizeSignatureRef.current[layer.id];
    if (previous === signature) return;
    // A design that was saved with its size opens at that size.
    const restored = previous === undefined && !!layer.transform && !isUnplaced(layer.transform);
    if ((obj as any)._userScaled || restored) {
      layerSizeSignatureRef.current[layer.id] = signature;
      return;
    }
    const zone = getPrintZone(layer.side);
    const ratio = product.px_to_mm_ratio || 0;
    const targetCm = layer.sizeMinCm != null && layer.sizeMaxCm != null
      ? (layer.sizeMinCm + layer.sizeMaxCm) / 2
      : (layer.sizeMaxCm ?? layer.sizeMinCm ?? null);
    if (!zone || !ratio || !targetCm) {
      layerSizeSignatureRef.current[layer.id] = signature;
      return;
    }
    const baseWidth = obj.width || (obj.getScaledWidth() / Math.max(obj.scaleX || 1, 0.001));
    const baseHeight = obj.height || (obj.getScaledHeight() / Math.max(obj.scaleY || 1, 0.001));
    if (!baseWidth || !baseHeight) {
      layerSizeSignatureRef.current[layer.id] = signature;
      return;
    }
    const targetPx = Math.max(24, targetCm * 10 * ratio);
    const zoneLimit = Math.max(24, Math.min(zone.width, zone.height));
    const boundedTargetPx = Math.min(targetPx, zoneLimit);
    const nextScale = Math.max(0.05, Math.min(boundedTargetPx / baseWidth, boundedTargetPx / baseHeight));
    // Preserve current center position when resizing
    const currentCx = (obj.left ?? 0) + (obj.getScaledWidth() / 2);
    const currentCy = (obj.top ?? 0) + (obj.getScaledHeight() / 2);
    const newW = baseWidth * nextScale;
    const newH = baseHeight * nextScale;
    obj.set({
      scaleX: nextScale,
      scaleY: nextScale,
      left: currentCx - newW / 2,
      top: currentCy - newH / 2,
    });
    obj.setCoords();
    layerSizeSignatureRef.current[layer.id] = signature;
    if (layer.transform && !isUnplaced(layer.transform)) onLayerResizedRef.current?.(layer.id, readTransform(obj));
  };

  const readTransform = (obj: fabric.Object): NonNullable<PrintLayer["transform"]> => ({
    left: obj.left ?? 0,
    top: obj.top ?? 0,
    scaleX: obj.scaleX ?? 1,
    scaleY: obj.scaleY ?? 1,
    angle: obj.angle ?? 0,
    flipX: obj.flipX ?? false,
  });

  /** Applies opacity and keeps the first position, so undo can return to it. */
  const rememberPlacement = (obj: fabric.Object, layer: PrintLayer) => {
    obj.set("opacity", layer.opacity ?? 1);
    initialTransforms.current[layer.id] ??= readTransform(obj);
  };

  /** Restored layers and other sides load quietly; only the layer being edited gets handles. */
  const selectIfActive = (canvas: fabric.Canvas, obj: fabric.Object, layerId: string) => {
    if (!readOnly && activeLayerIdRef.current === layerId) canvas.setActiveObject(obj);
  };

  const placeNewLayer = (canvas: fabric.Canvas, img: fabric.Image, layer: PrintLayer) => {
    const iw = img.width || CANVAS_SIZE;
    const ih = img.height || CANVAS_SIZE;
    const saved = layerTransforms.current[layer.id];
    if (saved) {
      img.set({
        left: saved.left,
        top: saved.top,
        scaleX: saved.scaleX,
        scaleY: saved.scaleY,
        angle: saved.angle,
        flipX: saved.flipX,
          hasControls: !readOnly,
          hasBorders: !readOnly,
          selectable: !readOnly,
          evented: !readOnly,
        lockUniScaling: true,
      });
    } else {
      const scale = Math.min((CANVAS_SIZE * 0.4) / iw, (CANVAS_SIZE * 0.4) / ih);
      img.scale(scale);
      img.set({
        left: (CANVAS_SIZE - img.getScaledWidth()) / 2,
        top: (CANVAS_SIZE - img.getScaledHeight()) / 2,
        hasControls: true,
        hasBorders: true,
        lockUniScaling: true,
      });
    }
    (img as any)._isLayer = true;
    (img as any)._layerId = layer.id;
    (img as any)._layerUrl = layer.url;
    syncLayerSizing(img, layer);
    rememberPlacement(img, layer);
    canvas.add(img);
    selectIfActive(canvas, img, layer.id);
    if (overlayRef.current) canvas.bringToFront(overlayRef.current);
    try { canvas.renderAll(); } catch {}
    setHasObjects(true);
  };

  const buildTextObject = (layer: PrintLayer, saved?: { left: number; top: number; scaleX: number; scaleY: number; angle: number; flipX: boolean }) => {
    const fontFamily = layer.textFont ?? "Montserrat";
    const fontSize = layer.textFontSize ?? 48;
    const fill = layer.textColor ?? INK_BLACK;
    const content = layer.textContent ?? t("canvas.defaultText");
    const align = layer.textAlign ?? "center";
    const curve = layer.textCurve ?? 0;
    const baseLeft = saved?.left ?? CANVAS_SIZE / 2 - 80;
    const baseTop = saved?.top ?? CANVAS_SIZE / 2 - 30;
    const scaleX = saved?.scaleX ?? 1;
    const scaleY = saved?.scaleY ?? 1;
    const angle = saved?.angle ?? 0;

    const charSpacing = layer.textLetterSpacing != null ? layer.textLetterSpacing * 10 : 0;
    const lineHeight = layer.textLineHeight ?? 1.2;
    const fontWeight = layer.textBold ? "bold" : "normal";
    const fontStyle = layer.textItalic ? "italic" : "normal";

    if (curve !== 0) {
      const curved = new fabric.IText(content, {
        fontFamily,
        fontSize,
        fill,
        textAlign: align,
        hasControls: !readOnly,
        hasBorders: !readOnly,
        selectable: !readOnly,
        evented: !readOnly,
        left: baseLeft,
        top: baseTop,
        scaleX,
        scaleY,
        angle,
        editable: !readOnly,
        charSpacing,
        lineHeight,
        fontWeight,
        fontStyle,
      } as any);
      curveText(curved, curve);
      // The place saved with the design is the corner of the finished arc.
      if (saved && !isUnplaced(saved)) curved.set({ left: baseLeft, top: baseTop });
      return curved;
    }

    const textbox = new fabric.Textbox(content, {
      fontFamily,
      fontSize,
      fill,
      textAlign: align,
      hasControls: !readOnly,
      hasBorders: !readOnly,
      selectable: !readOnly,
      evented: !readOnly,
      left: baseLeft,
      top: baseTop,
      scaleX,
      scaleY,
      angle,
      width: layer.textBoxWidth ?? TEXT_MAX_WIDTH,
      editable: !readOnly,
      charSpacing,
      lineHeight,
      fontWeight,
      fontStyle,
    });

    if (!readOnly) {
      textbox.setControlsVisibility({
        mt: false,
        mb: false,
        ml: true,
        mr: true,
      });
    }

    return textbox;
  };

  const pendingTexts = useRef(new Set<string>());
  const shownLayers = useRef<PrintLayer[]>([]);

  const placeTextLayer = (added: PrintLayer) => {
    if (pendingTexts.current.has(added.id)) return;
    pendingTexts.current.add(added.id);
    ensureFont(added.textFont ?? "Montserrat").then(() => {
      pendingTexts.current.delete(added.id);
      const canvas = fabricRef.current;
      // The layer may have been changed, removed or left on another side meanwhile.
      const layer = shownLayers.current.find((l) => l.id === added.id);
      if (!canvas || !layer || canvas.getObjects().some((obj) => (obj as any)._layerId === layer.id)) return;
      const text = buildTextObject(layer, layerTransforms.current[layer.id]);
      (text as any)._isLayer = true;
      (text as any)._layerId = layer.id;
      (text as any)._isText = true;
      (text as any)._textCurve = layer.textCurve ?? 0;
      const saved = layerTransforms.current[layer.id];
      const isNew = !saved || isUnplaced(saved);
      if (text instanceof fabric.Textbox && layer.textBoxWidth == null) {
        const left = text.left;
        hugText(text);
        if (!isNew) text.set("left", left);
      }
      syncLayerSizing(text, layer);
      if (isNew) {
        text.set({
          left: (CANVAS_SIZE - text.getScaledWidth()) / 2,
          top: (saved?.top ?? CANVAS_SIZE / 2) - text.getScaledHeight() / 2,
        });
        text.setCoords();
      }
      rememberPlacement(text, layer);
      canvas.add(text);
      selectIfActive(canvas, text, layer.id);
      if (overlayRef.current) canvas.bringToFront(overlayRef.current);
      try { canvas.renderAll(); } catch {}
      setHasObjects(true);
    });
  };

  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const sideLayers = layers.filter((layer) => layer.side === activeSide);
    shownLayers.current = sideLayers;
    const wantedIds = new Set(sideLayers.map((layer) => layer.id));

    // Snapshot current positions BEFORE removing objects (side switch persistence)
    canvas.getObjects()
      .filter((obj) => (obj as any)._isLayer && !wantedIds.has((obj as any)._layerId))
      .forEach((obj) => {
        const id = (obj as any)._layerId as string;
        if (id) {
          layerTransforms.current[id] = {
            left: obj.left ?? 0,
            top: obj.top ?? 0,
            scaleX: obj.scaleX ?? 1,
            scaleY: obj.scaleY ?? 1,
            angle: obj.angle ?? 0,
            flipX: obj.flipX ?? false,
          };
        }
        canvas.remove(obj);
      });

    const existingIds = new Set(canvas.getObjects().filter((obj) => (obj as any)._isLayer).map((obj) => (obj as any)._layerId as string));

    const layerSrc = (url: string, uploadedUrl?: string): string => {
      if (url.startsWith("blob:")) return url;
      if (url.startsWith("http")) return `/api/proxy-image?url=${encodeURIComponent(url)}`;
      if (uploadedUrl?.startsWith("http")) return `/api/proxy-image?url=${encodeURIComponent(uploadedUrl)}`;
      return uploadedUrl || url;
    };

    sideLayers.forEach((layer) => {
      const existing = canvas.getObjects().find((obj) => (obj as any)._layerId === layer.id);

      if (layer.kind === "text") {
        if (existing && (existing as any)._isText) {
          ensureFont(layer.textFont ?? "Montserrat").then(() => {
            if (!fabricRef.current) return;
            const needsReplace = (existing as any)._textCurve !== (layer.textCurve ?? 0);
            if (needsReplace) {
              const saved = {
                left: existing.left ?? 0,
                top: existing.top ?? 0,
                scaleX: existing.scaleX ?? 1,
                scaleY: existing.scaleY ?? 1,
                angle: existing.angle ?? 0,
                flipX: existing.flipX ?? false,
              };
              canvas.remove(existing);
              const newText = buildTextObject(layer, saved);
              (newText as any)._isLayer = true;
              (newText as any)._layerId = layer.id;
              (newText as any)._isText = true;
              (newText as any)._textCurve = layer.textCurve ?? 0;
              syncLayerSizing(newText, layer);
              newText.set("opacity", layer.opacity ?? 1);
              canvas.add(newText);
              selectIfActive(canvas, newText, layer.id);
            } else {
              const textObj = existing as fabric.IText;
              // Don't overwrite text while user is editing inline on canvas
              if ((textObj as any).isEditing) {
                syncLayerSizing(textObj, layer);
              } else {
                const charSpacing = layer.textLetterSpacing != null ? layer.textLetterSpacing * 10 : 0;
                const lineHeight = layer.textLineHeight ?? 1.2;
                const fontWeight = layer.textBold ? "bold" : "normal";
                const fontStyle = layer.textItalic ? "italic" : "normal";

                textObj.set({
                  text: layer.textContent ?? t("canvas.defaultText"),
                  fill: layer.textColor ?? INK_BLACK,
                  fontFamily: layer.textFont ?? "Montserrat",
                  fontSize: layer.textFontSize ?? 48,
                  textAlign: layer.textAlign ?? "center",
                  charSpacing,
                  lineHeight,
                  fontWeight,
                  fontStyle,
                } as any);
                if (existing instanceof fabric.Textbox) {
                  if (layer.textBoxWidth != null) {
                    existing.set("width", layer.textBoxWidth);
                    delete (existing as any)._hugWidth;
                  } else {
                    const before = existing.width;
                    hugText(existing);
                    // Still at the size of its price tier: keep it there as the text changes.
                    if (existing.width !== before) layerSizeSignatureRef.current[layer.id] = "";
                  }
                }
                if (layer.textCurve) {
                  const before = textObj.width;
                  curveText(textObj, layer.textCurve);
                  if (textObj.width !== before) layerSizeSignatureRef.current[layer.id] = "";
                } else if (typeof (textObj as any).initDimensions === "function") (textObj as any).initDimensions();
                syncLayerSizing(textObj, layer);
              }
            }
            try { fabricRef.current.renderAll(); } catch {}
          });
          return;
        }
        if (!existingIds.has(layer.id)) placeTextLayer(layer);
        return;
      }

      if (existing && (existing as any)._layerUrl !== layer.url) {
        const saved = {
          left: existing.left ?? 0,
          top: existing.top ?? 0,
          scaleX: existing.scaleX ?? 1,
          scaleY: existing.scaleY ?? 1,
          angle: existing.angle ?? 0,
          flipX: existing.flipX ?? false,
        };
        canvas.remove(existing);
        const src = layerSrc(layer.url, layer.uploadedUrl);
        const options = src.startsWith("blob:") ? {} : { crossOrigin: "anonymous" };
        fabric.Image.fromURL(src, (img) => {
          img.set({
            left: saved.left,
            top: saved.top,
            scaleX: saved.scaleX,
            scaleY: saved.scaleY,
            angle: saved.angle,
            flipX: saved.flipX,
            hasControls: !readOnly,
            hasBorders: !readOnly,
            selectable: !readOnly,
            evented: !readOnly,
            lockUniScaling: true,
          });
          (img as any)._isLayer = true;
          (img as any)._layerId = layer.id;
          (img as any)._layerUrl = layer.url;
          if (!fabricRef.current) return;
          syncLayerSizing(img, layer);
          img.set("opacity", layer.opacity ?? 1);
          canvas.add(img);
          selectIfActive(canvas, img, layer.id);
          if (overlayRef.current) canvas.bringToFront(overlayRef.current);
          canvas.renderAll();
        }, options as any);
        return;
      }

      if (existingIds.has(layer.id) || loadingIds.current.has(layer.id)) {
        // Still need to sync sizing even for existing layers (e.g. dropdown size change)
        const existingObj = canvas.getObjects().find((obj) => (obj as any)._layerId === layer.id);
        if (existingObj) {
          syncLayerSizing(existingObj, layer);
          canvas.renderAll();
        }
        return;
      }
      const src = layerSrc(layer.url, layer.uploadedUrl);
      const options = src.startsWith("blob:") ? {} : { crossOrigin: "anonymous" };
      loadingIds.current.add(layer.id);
      fabric.Image.fromURL(src, (img) => {
        loadingIds.current.delete(layer.id);
        if (!fabricRef.current) return;
        if ((img.width === 0 || img.height === 0) && layer.uploadedUrl) {
          const fallbackSrc = `/api/proxy-image?url=${encodeURIComponent(layer.uploadedUrl)}`;
          fabric.Image.fromURL(fallbackSrc, (img2) => {
            if (!fabricRef.current || canvas.getObjects().some((obj) => (obj as any)._layerId === layer.id)) return;
            placeNewLayer(canvas, img2, layer);
          }, { crossOrigin: "anonymous" });
          return;
        }
        if (canvas.getObjects().some((obj) => (obj as any)._layerId === layer.id)) return;
        placeNewLayer(canvas, img, layer);
      }, options as any);
    });

    setHasObjects(sideLayers.length > 0);
    const total = canvas.getObjects().filter((obj) => (obj as any)._isLayer).length;
    sideLayers.forEach((layer, index) => {
      const obj = canvas.getObjects().find((item) => (item as any)._layerId === layer.id);
      if (!obj) return;
      obj.set("opacity", layer.opacity ?? 1);
      canvas.moveTo(obj, total - 1 - index);
    });
    if (overlayRef.current) canvas.bringToFront(overlayRef.current);
    canvas.renderAll();
  }, [layers, activeSide]);

  // Undo and redo change the layers; move the objects on the canvas to match.
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || historyTick === 0) return;
    for (const layer of layersRef.current) {
      const transform = layer.transform ?? initialTransforms.current[layer.id];
      if (!transform) continue;
      layerTransforms.current[layer.id] = { ...transform };
      const obj = canvas.getObjects().find((item) => (item as any)._layerId === layer.id);
      if (!obj) continue;
      obj.set({ ...transform });
      obj.setCoords();
    }
    canvas.renderAll();
  }, [historyTick]);

  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    if (!activeLayerId) {
      canvas.discardActiveObject();
      canvas.renderAll();
      return;
    }
    const obj = canvas.getObjects().find((item) => (item as any)._layerId === activeLayerId);
    if (obj) {
      canvas.setActiveObject(obj);
      canvas.renderAll();
    }
  }, [activeLayerId]);

  const capture = useCallback((withGarment: boolean): string => {
    const canvas = fabricRef.current;
    if (!canvas) return "";
    const active = canvas.getActiveObject();
    const garment = canvas.backgroundImage;
    if (active) active.set({ hasControls: false, hasBorders: false });
    if (overlayRef.current) overlayRef.current.set("visible", false);
    if (!withGarment) canvas.backgroundImage = undefined;
    canvas.renderAll();
    const multiplier = CANVAS_SIZE / canvas.getWidth();
    let dataUrl = "";
    try {
      dataUrl = canvas.toDataURL({ format: "png", quality: 1, multiplier });
    } catch (err) {
      console.error("[ClientCanvas] toDataURL failed:", err);
    }
    if (active) active.set({ hasControls: true, hasBorders: true });
    if (overlayRef.current) overlayRef.current.set("visible", true);
    canvas.backgroundImage = garment;
    canvas.renderAll();
    return dataUrl;
  }, []);
  const captureNow = useCallback(() => capture(true), [capture]);

  useEffect(() => {
    if (capturePrintsRef) capturePrintsRef.current = () => capture(false);
  }, [capture, capturePrintsRef]);

  useEffect(() => {
    if (captureRef) captureRef.current = captureNow;
  }, [captureNow, captureRef]);

  const handleSave = useCallback((): string => {
    const dataUrl = captureNow();
    onSave(dataUrl, activeSide, 0);
    return dataUrl;
  }, [captureNow, onSave, activeSide]);

  useEffect(() => {
    if (saveRef) saveRef.current = handleSave;
  }, [handleSave, saveRef]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (readOnly) return;
      // Never intercept when user is typing in an input, textarea, or contenteditable
      const tag = (document.activeElement as HTMLElement)?.tagName?.toLowerCase();
      const isEditable = tag === "input" || tag === "textarea" || (document.activeElement as HTMLElement)?.isContentEditable;
      if (isEditable) return;

      // Ctrl+Z / Cmd+Z - Undo
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        onUndoRef.current?.();
        return;
      }

      // Ctrl+Shift+Z / Cmd+Shift+Z - Redo
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        onRedoRef.current?.();
        return;
      }

      const canvas = fabricRef.current;
      if (!canvas) return;

      const activeObj = canvas.getActiveObject();
      if (!activeObj || !(activeObj as any)._isLayer) return;

      // Delete key (works on Mac and Windows)
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        const layerId = (activeObj as any)._layerId;
        canvas.remove(activeObj);
        canvas.renderAll();
        if (onLayerDeleteRef.current) onLayerDeleteRef.current(layerId);
        return;
      }

      // Ctrl+C / Cmd+C - Copy
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
        e.preventDefault();
        const layerId = (activeObj as any)._layerId;
        const layer = layersRef.current.find((l) => l.id === layerId);
        if (layer) {
          (canvas as any)._clipboard = { layer, fabricObj: fabric.util.object.clone(activeObj.toObject()) };
        }
        return;
      }

      // Ctrl+V / Cmd+V - Paste
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
        e.preventDefault();
        const clipboard = (canvas as any)._clipboard;
        if (!clipboard) return;
        
        const { layer, fabricObj } = clipboard;
        if (!layer) return;

        // Create new layer with duplicated data
        const newId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const newLayer: PrintLayer = {
          ...layer,
          id: newId,
          file: new File([], layer.file?.name || "layer", { type: "application/octet-stream" }),
        };

        // Notify parent to add layer to state
        if (onLayerDuplicateRef.current) {
          onLayerDuplicateRef.current(newLayer);
        }

        // Add to canvas with offset
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (fabric.util.enlivenObjects as any)([fabricObj], (objects: fabric.Object[]) => {
          objects.forEach((obj) => {
            obj.set({ 
              left: (obj.left || 0) + 10, 
              top: (obj.top || 0) + 10,
              evented: true,
              selectable: true,
            });
            (obj as any)._isLayer = true;
            (obj as any)._layerId = newId;
            (obj as any)._layerUrl = newLayer.url;
            if ((obj as any)._isText) {
              (obj as any)._textCurve = layer.textCurve ?? 0;
            }
            canvas.add(obj);
          });
          canvas.setActiveObject(objects[0]);
          canvas.renderAll();
        });
        
        // Select the new layer
        onLayerSelectRef.current?.(newId);
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [readOnly]);

  return (
    <div className="flex h-full min-h-0 w-full flex-col items-center gap-3">
      <div ref={containerRef} className="flex min-h-0 w-full flex-1 items-center justify-center">
        <div
          className="relative shrink-0"
          style={{ width: canvasSize, height: canvasSize }}
          onPointerEnter={() => setCanvasHovered(true)}
          onPointerLeave={() => setCanvasHovered(false)}
        >
          <div className="h-full w-full overflow-hidden rounded-2xl border border-border/60 bg-card shadow-lg" style={photo === "missing" || photo === "failed" ? { backgroundColor: garmentColor } : undefined}>
            <canvas ref={canvasRef} />
          </div>
          {/* Print area: dashed rectangle, size label on hover or while a layer is selected */}
          {(() => {
            const zone = printZones[activeSide];
            if (!zone || photo !== "ready") return null;
            const k = canvasSize / CANVAS_SIZE;
            const ratio = product.px_to_mm_ratio || 0;
            const wMm = zone.width_mm ?? (ratio ? zone.width / ratio : null);
            const hMm = zone.height_mm ?? (ratio ? zone.height / ratio : null);
            const cm = (v: number) => (Math.round(v) / 10).toLocaleString(locale);
            const cmUnit = (v: number) =>
              (Math.round(v) / 10).toLocaleString(locale, { style: "unit", unit: "centimeter" });
            const showLabel = canvasHovered || !!activeLayerId;
            return (
              <div
                aria-hidden="true"
                className="absolute z-[5] pointer-events-none rounded-[3px] border border-dashed border-foreground/35"
                style={{ left: zone.x * k, top: zone.y * k, width: zone.width * k, height: zone.height * k }}
              >
                {wMm && hMm && (
                  <span
                    className={`absolute -top-5 left-0 rounded bg-foreground/80 px-1.5 py-0.5 text-xs font-medium leading-none text-background whitespace-nowrap transition-opacity ${showLabel ? "opacity-100" : "opacity-0"}`}
                  >
                    {cm(wMm)} × {cmUnit(hMm)}
                  </span>
                )}
              </div>
            );
          })()}
          {/* Skeleton overlay — shown until background image is loaded */}
          {(photo === "missing" || photo === "failed") && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end gap-1 rounded-2xl p-4 text-center" role="status">
              <div className="flex max-w-xs flex-col items-center gap-1 rounded-xl bg-background/95 px-4 py-3">
                <ImageOff className="size-5 text-muted-foreground" aria-hidden="true" />
                <p className="text-sm font-medium">{t(photo === "missing" ? "canvas.noPhotoTitle" : "canvas.photoFailed")}</p>
                {photo === "missing" ? (
                  <p className="text-sm text-muted-foreground">{t("canvas.noPhotoText")}</p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPhotoAttempt((n) => n + 1)}
                    className="pointer-events-auto h-11 rounded-full px-4 text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {t("common.retry")}
                  </button>
                )}
              </div>
            </div>
          )}
          {photo === "loading" && (
            <div className="absolute inset-0 rounded-2xl overflow-hidden z-10 pointer-events-none bg-muted/60">
              <div className="w-full h-full flex flex-col items-center justify-center gap-3">
                <Shirt className="w-12 h-12 opacity-15 text-foreground" aria-hidden="true" />
                <span className="text-xs font-medium text-muted-foreground tracking-wide select-none">{t("canvas.loadingImage")}</span>
              </div>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-[shimmer_1.4s_ease-in-out_infinite]"
                style={{ backgroundSize: "200% 100%", animation: "shimmer 1.4s ease-in-out infinite" }}
              />
            </div>
          )}
        </div>
      </div>

      {onSideChange && !hideSides && (() => {
        const images = garmentSides(product, variantImages);
        const order = ["front", "back", "neck_inner", "sleeve_left", "sleeve_right"];
        const keys = Array.from(new Set([
          ...Object.keys(images).filter((key) => images[key]),
          ...Object.keys(printZones).filter((key) => printZones[key]),
        ])).sort((a, b) => {
          const ia = order.indexOf(a), ib = order.indexOf(b);
          return (ia === -1 ? order.length : ia) - (ib === -1 ? order.length : ib);
        });
        if (keys.length <= 1) return null;
        const labelMap: Record<string, string> = {
          front: t("canvas.sides.front"), back: t("canvas.sides.back"), left: t("canvas.sides.left"), right: t("canvas.sides.right"),
          neck_inner: t("canvas.sides.neck_inner"), sleeve_left: t("canvas.sides.sleeve_left"), sleeve_right: t("canvas.sides.sleeve_right"),
        };
        return (
          <div className="flex max-w-full shrink-0 items-center gap-2 overflow-x-auto p-0.5 [scrollbar-width:none] max-lg:max-w-[calc(100%-6.5rem)]">
            {keys.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => onSideChange(key)}
                aria-pressed={activeSide === key}
                className={`h-11 shrink-0 rounded-full border px-5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  activeSide === key ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground border-border hover:border-primary/50"
                }`}
              >
                {printZones[key]?.label || labelMap[key] || key}
              </button>
            ))}
          </div>
        );
      })()}
    </div>
  );
}
