import { Suspense } from "react";
import { OrderSkeleton, OrderSkeletonForUrl } from "./_components/OrderSkeleton";

export default function OrderLoading() {
  return (
    <Suspense fallback={<OrderSkeleton />}>
      <OrderSkeletonForUrl />
    </Suspense>
  );
}
