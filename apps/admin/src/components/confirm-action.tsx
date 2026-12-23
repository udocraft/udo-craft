"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ConfirmOptions {
  /** The question, naming the thing: "Видалити тип «Тканина»?" */
  title: string;
  /** What happens, and whether it can be undone. */
  description: string;
  /** The verb on the button, never "OK". */
  action: string;
  /** False for actions that do not delete or return anything. */
  destructive?: boolean;
}

type Ask = (options: ConfirmOptions) => Promise<boolean>;
let ask: Ask | null = null;

/** Asks before an action that is hard to undo. Resolves to false when the person changes their mind. */
export const confirmAction: Ask = (options) => ask?.(options) ?? Promise.resolve(false);

/** Renders the dialog of confirmAction. Mounted once, in the dashboard layout. */
export function ConfirmHost() {
  const [options, setOptions] = React.useState<ConfirmOptions | null>(null);
  const [open, setOpen] = React.useState(false);
  const answer = React.useRef<((value: boolean) => void) | null>(null);

  const close = React.useCallback((value: boolean) => {
    answer.current?.(value);
    answer.current = null;
    setOpen(false);
  }, []);

  React.useEffect(() => {
    const show: Ask = (next) => new Promise<boolean>((resolve) => {
      answer.current?.(false);
      answer.current = resolve;
      setOptions(next);
      setOpen(true);
    });
    ask = show;
    return () => { if (ask === show) ask = null; answer.current?.(false); };
  }, []);

  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next) close(false); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{options?.title}</AlertDialogTitle>
          <AlertDialogDescription>{options?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Скасувати</AlertDialogCancel>
          <Button variant={options?.destructive === false ? "default" : "destructive"} onClick={() => close(true)}>{options?.action}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
