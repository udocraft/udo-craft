import Link from "next/link";
import { ExternalLink, Package } from "lucide-react";
import { lineDetails, lineName, lineNote, linePrice, linePrints, type OrderLine } from "@/lib/leads/order-items";
import { productHref } from "@/lib/leads/links";
import { fmtMoney } from "@/lib/utils";

/** The products of an order with everything production needs: size, colour, every print and the note. */
export function OrderLines({ lines, onNavigate }: { lines: (OrderLine & { mockup_url?: string })[]; onNavigate?: () => void }) {
  if (lines.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">У цьому замовленні ще немає товарів</p>;
  return (
    <ul className="divide-y divide-border/40">
      {lines.map((line) => {
        const name = lineName(line);
        const price = linePrice(line);
        const note = lineNote(line);
        return (
          <li key={line.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
            {line.mockup_url ? (
              <a href={line.mockup_url} target="_blank" rel="noopener noreferrer" aria-label={`Відкрити макет: ${name}`} className="size-20 shrink-0 overflow-hidden rounded-lg border border-border/50 bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={line.mockup_url} alt="" className="size-full object-contain" />
              </a>
            ) : (
              <div className="flex size-20 shrink-0 items-center justify-center rounded-lg border border-border/50 bg-muted"><Package className="size-6 text-muted-foreground" aria-hidden="true" /></div>
            )}
            <div className="min-w-0 flex-1 space-y-1.5 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                {line.product_id ? <Link href={productHref(line.product_id)} onClick={onNavigate} className="font-medium hover:text-primary hover:underline">{name}</Link> : <span className="font-medium">{name}</span>}
                <span className="font-medium tabular-nums">{fmtMoney(price.totalCents)}</span>
              </div>
              <p className="flex flex-wrap justify-between gap-x-3 text-muted-foreground">
                <span>{lineDetails(line) || "Без розміру й кольору"}</span>
                <span className="tabular-nums">{line.quantity} шт. × {fmtMoney(price.unitCents)}</span>
              </p>
              {linePrints(line).map((print, i) => (
                <p key={i} className="flex flex-wrap items-center gap-x-2">
                  <span>{print.side}{print.method && <span className="text-muted-foreground"> · {print.method}</span>}</span>
                  {print.text && <span className="min-w-0 break-words text-muted-foreground">{print.text}</span>}
                  {print.url && <a href={print.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><ExternalLink className="size-3.5" aria-hidden="true" />Файл друку</a>}
                </p>
              ))}
              {note && <p className="whitespace-pre-wrap rounded-md bg-muted/60 px-2.5 py-1.5">{note}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
