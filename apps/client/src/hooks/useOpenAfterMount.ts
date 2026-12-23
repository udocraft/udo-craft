import { useEffect, useState } from "react";

/**
 * For panels whose code loads on the first click: they mount already open, and base-ui
 * plays no enter transition for that. Opening right after mount makes the first opening
 * move like every later one.
 */
export function useOpenAfterMount(open: boolean): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted && open;
}
