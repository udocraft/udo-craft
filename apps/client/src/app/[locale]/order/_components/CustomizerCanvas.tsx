"use client";

import React from "react";
import type { Product, PrintZonesMap, PrintLayer } from "@udo/shared";
import type { TextLayerPatch } from "./editor/TextPanel";
import dynamic from "next/dynamic";

const ProductCanvas = dynamic(() => import("@/components/ProductCanvas"), { ssr: false });

interface ProductWithConfig extends Product {
  size_chart_id?: string | null;
  print_area_ids?: string[];
}

interface CustomizerCanvasProps {
  product: ProductWithConfig;
  printZones: PrintZonesMap;
  layers: PrintLayer[];
  activeSide: string;
  activeLayerId: string | null;
  selectedVariantImages?: Record<string, string>;
  canvasSaveRef: React.MutableRefObject<(() => string) | null>;
  captureRef: React.MutableRefObject<(() => string) | null>;
  capturePrintsRef: React.MutableRefObject<(() => string) | null>;
  garmentColor?: string;
  fabricCanvasRef?: React.MutableRefObject<import("fabric").fabric.Canvas | null>;
  onSideChange: (side: string) => void;
  onSave: (dataUrl: string, side: string, mm: number) => void;
  onOffsetChange: (mm: number) => void;
  onLayerSelect: (id: string | null) => void;
  onLayerDelete: (id: string) => void;
  onLayerDuplicate: (layer: PrintLayer) => void;
  onLayerTransformChange: (id: string, transform: { left: number; top: number; scaleX: number; scaleY: number; angle: number; flipX: boolean }, sizePx?: number) => void;
  onLayerResized?: (id: string, transform: NonNullable<PrintLayer["transform"]>) => void;
  onTextChange: (id: string, patch: TextLayerPatch) => void;
  onLayerPatch?: (id: string, patch: Partial<PrintLayer>) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  historyTick?: number;
  hideSides?: boolean;
  readOnly?: boolean;
}

export function CustomizerCanvas({
  product, printZones, layers, activeSide, activeLayerId,
  selectedVariantImages, canvasSaveRef, captureRef, capturePrintsRef, garmentColor, fabricCanvasRef,
  onSideChange, onSave, onOffsetChange, onLayerSelect,
  onLayerDelete, onLayerDuplicate, onLayerTransformChange, onLayerResized,
  onTextChange, onLayerPatch, onUndo, onRedo, historyTick, hideSides, readOnly,
}: CustomizerCanvasProps) {
  return (
    <ProductCanvas
      product={product}
      printZones={printZones}
      layers={layers}
      activeSide={activeSide}
      onSideChange={onSideChange}
      variantImages={selectedVariantImages}
      onSave={onSave}
      onOffsetChange={onOffsetChange}
      saveRef={canvasSaveRef}
      captureRef={captureRef}
      capturePrintsRef={capturePrintsRef}
      garmentColor={garmentColor}
      fabricCanvasRef={fabricCanvasRef}
      activeLayerId={activeLayerId}
      onLayerSelect={onLayerSelect}
      onLayerDelete={onLayerDelete}
      onLayerDuplicate={onLayerDuplicate}
      onLayerTransformChange={onLayerTransformChange}
      onLayerResized={onLayerResized}
      onTextChange={(id, textContent) => onTextChange(id, { textContent })}
      onLayerPatch={onLayerPatch}
      onUndo={onUndo}
      onRedo={onRedo}
      historyTick={historyTick}
      hideSides={hideSides}
      readOnly={readOnly}
    />
  );
}
