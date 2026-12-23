import { Skeleton } from "@udo/ui/components/ui/skeleton";

/** Same split as the product page: gallery on the left, buying column on the right. */
export default function ProductLoading() {
  return (
    <div aria-busy="true" className="min-h-dvh bg-background">
      <div className="h-14 border-b border-border bg-card lg:h-24" />
      <div className="lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Skeleton className="aspect-[4/5] rounded-none lg:aspect-auto lg:h-[calc(100dvh-6rem)]" />
        <div className="px-gutter py-8 lg:px-12 lg:py-12 xl:px-16">
          <div className="max-w-xl space-y-7">
            <div className="space-y-3">
              <Skeleton className="h-11 w-2/3" />
              <Skeleton className="h-5 w-40" />
              <div className="flex gap-2">
                <Skeleton className="h-6 w-28 rounded-full" />
                <Skeleton className="h-6 w-36 rounded-full" />
              </div>
            </div>
            <div className="flex items-center gap-4">
              <Skeleton className="h-10 w-24" />
              <Skeleton className="h-14 flex-1 rounded-full" />
            </div>
            <div className="flex gap-3">
              <Skeleton className="size-9 rounded-full" />
              <Skeleton className="size-9 rounded-full" />
            </div>
            <div className="flex gap-2">
              {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="size-12 rounded-full" />)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
