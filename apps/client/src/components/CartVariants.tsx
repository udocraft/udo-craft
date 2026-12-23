import { cn } from "@/lib/utils";
import { describeVariants } from "@/lib/cart-designs";

/** Colours, sizes and quantities of one design in the cart, one row per colour. */
export function CartVariants({ lines, className }: { lines: { color?: string; size: string; quantity: number }[]; className?: string }) {
  return (
    <ul className={cn("text-sm text-muted-foreground", className)}>
      {describeVariants(lines).map((text) => <li key={text}>{text}</li>)}
    </ul>
  );
}
