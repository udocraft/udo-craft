import type { ReadonlyURLSearchParams } from "next/navigation";
import type { Params } from "next/dist/shared/lib/router/utils/route-matcher";

// The pages folder makes Next type these hooks as nullable for the whole app, because they are null
// under the Pages Router. Only _error.tsx is rendered there and it does not use them, so keep the
// App Router types for everything in src/app.
declare module "next/navigation" {
  export function useSearchParams(): ReadonlyURLSearchParams;
  export function usePathname(): string;
  export function useParams<T extends Params = Params>(): T;
}
