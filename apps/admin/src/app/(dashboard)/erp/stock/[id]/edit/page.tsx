"use client";

import { useParams } from "next/navigation";
import { StockForm } from "../../_components/StockForm";

export default function EditStockItemPage() {
  const { id } = useParams<{ id: string }>();
  return <StockForm id={id} />;
}
