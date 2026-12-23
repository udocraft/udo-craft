"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

/**
 * Opens the order named in `?leadId=`. Lists hold only the newest orders, so an older one is
 * loaded on its own. Each id is opened once: a refresh of the list must not reopen what was closed.
 */
export function useLinkedLead<T extends { id: string }>(leadId: string | null, leads: T[], loading: boolean, open: (lead: T, listed: boolean) => void) {
  const opened = useRef<string | null>(null);
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    if (!leadId) opened.current = null;
    if (!leadId || loading || opened.current === leadId) return;
    opened.current = leadId;
    const found = leads.find((l) => l.id === leadId);
    if (found) return openRef.current(found, true);
    fetch(`/api/leads/${leadId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((lead: T) => { if (opened.current === leadId) openRef.current(lead, false); })
      .catch(() => toast.error("Замовлення не знайдено"));
  }, [leadId, leads, loading]);
}
