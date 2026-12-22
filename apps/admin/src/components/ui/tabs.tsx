export * from "@udo/ui/components/ui/tabs"

import type * as React from "react"
import { TabsList as SharedTabsList } from "@udo/ui/components/ui/tabs"

/** Admin tabs are underlined page tabs, so they default to the `line` variant. */
export function TabsList({ variant = "line", ...props }: React.ComponentProps<typeof SharedTabsList>) {
  return <SharedTabsList variant={variant} {...props} />
}
