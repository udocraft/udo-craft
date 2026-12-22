export * from "@udo/ui/components/ui/dialog"

import type * as React from "react"
import { DialogContent as SharedDialogContent } from "@udo/ui/components/ui/dialog"

/** Admin dialogs hold forms, so they default to `lg` (the shared default is `sm`). */
export function DialogContent({ maxWidth = "lg", ...props }: React.ComponentProps<typeof SharedDialogContent>) {
  return <SharedDialogContent maxWidth={maxWidth} {...props} />
}
