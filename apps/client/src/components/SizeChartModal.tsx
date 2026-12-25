"use client";

import { useTranslations } from "next-intl";

import { useState, useEffect } from "react";
import { X, Ruler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@udo/ui/components/ui/skeleton";

interface SizeChartRow { [col: string]: string; }
interface SizeChart { id: string; name: string; rows: SizeChartRow[]; image_url?: string | null; }

interface Props {
  chartId: string;
  trigger?: React.ReactNode;
}

export function SizeChartModal({ chartId, trigger }: Props) {
  const t = useTranslations("sizeChart");
  const [open, setOpen] = useState(false);
  const [chart, setChart] = useState<SizeChart | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open || !chartId || chart) return;
    setLoading(true);
    // Loaded on open so the Supabase client stays out of the page's first-load JS.
    import("@/lib/supabase/client")
      .then(({ createClient }) =>
        createClient().from("size_charts").select("id, name, rows, image_url").eq("id", chartId).single(),
      )
      .then(({ data }: { data: SizeChart | null }) => { if (data) setChart(data as SizeChart); })
      .finally(() => setLoading(false));
  }, [open, chartId, chart]);

  const columns = chart?.rows?.[0] ? Object.keys(chart.rows[0]) : [];
  // Focusable, so that the arrow keys can scroll it. From the table they scroll the whole pop-up too.
  const scrollable = { role: "region", "aria-label": t("title"), tabIndex: 0 };
  const pictureOnly = !loading && !!chart?.image_url && chart.rows.length === 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-primary hover:underline">
        {trigger ?? (
          <>
            <Ruler className="size-3.5" aria-hidden="true" />
            {t("title")}
          </>
        )}
      </DialogTrigger>

      <DialogContent showCloseButton={false} maxWidth="2xl" className="flex max-h-[80dvh] flex-col gap-0 overflow-hidden p-0">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border py-2 pl-5 pr-2">
          <div className="flex min-w-0 items-center gap-2">
            <Ruler className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <DialogTitle className="truncate font-semibold leading-snug">{chart?.name ?? t("title")}</DialogTitle>
          </div>
          <DialogClose render={<Button variant="ghost" size="icon" className="text-muted-foreground" aria-label={t("close")} />}>
            <X aria-hidden="true" />
          </DialogClose>
        </div>

        <div
          {...(pictureOnly && scrollable)}
          className="min-h-0 flex-1 overflow-auto p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          aria-busy={loading}
        >
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-9 w-full" />)}
            </div>
          ) : !chart || (chart.rows.length === 0 && !chart.image_url) ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{t("empty")}</p>
          ) : (
            <div className="space-y-5">
              {chart.image_url && (
                <div className="overflow-hidden rounded-xl border border-border bg-white">
                  <img src={chart.image_url} alt={t("schemeAlt", { name: chart.name })} className="max-h-[360px] w-full object-contain" />
                </div>
              )}
              {chart.rows.length > 0 && (
                <div {...scrollable} className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b-2 border-border">
                        {columns.map(col => (
                          <th key={col} className="px-4 py-2.5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wide whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {chart.rows.map((row, i) => (
                        <tr key={i} className={`border-b border-border last:border-0 ${i % 2 === 0 ? "" : "bg-muted/30"}`}>
                          {columns.map((col, j) => (
                            <td key={col} className={`px-4 py-2.5 ${j === 0 ? "font-bold text-foreground" : "text-muted-foreground"}`}>
                              {row[col] ?? "—"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-border bg-muted/30 px-5 py-3">
          <p className="text-xs text-muted-foreground">{t("note")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
