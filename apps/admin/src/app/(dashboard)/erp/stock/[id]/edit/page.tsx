"use client";

import { StockForm } from "../../_components/StockForm";

export default function EditStockItemPage({ params }: { params: { id: string } }) {
  const { id } = params;
  return <StockForm id={id} />;
}
