import { canTransitionLead, leadStatusLabel, type LeadStatusValue } from "@udo/shared";
import { notifyOrderStatus } from "@/lib/inbox/order-status";
import type { createServiceClient } from "@/lib/supabase/service";

import { storedProductName, type OrderLine } from "./order-items";

type Service = ReturnType<typeof createServiceClient>;

/**
 * Server-side status change triggered by another workflow (ERP production).
 * Moves the order only if the shared transition rules allow it and nobody changed
 * the status meanwhile, and always leaves a note in the order chat so staff can
 * see what happened. Never throws: production documents must not fail because
 * the linked order could not be updated.
 */
export async function syncLeadFromWorkflow(
  service: Service,
  leadId: string,
  opts: { to?: LeadStatusValue; note: string; actorEmail?: string | null },
): Promise<void> {
  try {
    const { data: lead, error } = await service.from("leads").select("id, status").eq("id", leadId).maybeSingle();
    if (error || !lead) return;

    let body = opts.note;
    let changedTo: LeadStatusValue | null = null;
    if (opts.to && lead.status !== opts.to && canTransitionLead(lead.status, opts.to)) {
      const { data: moved } = await service
        .from("leads")
        .update({ status: opts.to })
        .eq("id", leadId)
        .eq("status", lead.status)
        .select("id")
        .maybeSingle();
      if (moved) {
        body = `${opts.note}. Статус змінено: ${leadStatusLabel(lead.status)} → ${leadStatusLabel(opts.to)}`;
        changedTo = opts.to;
      }
    }

    await service.from("messages").insert({
      lead_id: leadId,
      body,
      sender: "manager",
      sender_email: opts.actorEmail ?? null,
      attachments: [],
      channel: "web",
    });
    if (changedTo) await notifyOrderStatus(service, leadId, changedTo);
  } catch (err) {
    console.error("[leads] workflow sync failed", err);
  }
}

/** Adds product names to order lines that did not store one, so no page has to show an id. */
export async function withProductNames<T extends { order_items?: unknown }>(service: Pick<Service, "from">, leads: T[]): Promise<T[]> {
  const lines = leads.flatMap((lead) => (Array.isArray(lead.order_items) ? (lead.order_items as OrderLine[]) : []));
  const ids = [...new Set(lines.filter((l) => l.product_id && !storedProductName(l)).map((l) => l.product_id as string))];
  if (ids.length === 0) return leads;
  const { data, error } = await service.from("products").select("id, name").in("id", ids);
  if (error) console.error("[leads] product names failed", error.message);
  const names = new Map((data ?? []).map((p: { id: string; name: string }) => [p.id, p.name]));
  return leads.map((lead) =>
    Array.isArray(lead.order_items)
      ? { ...lead, order_items: (lead.order_items as OrderLine[]).map((l) => ({ ...l, product_name: names.get(l.product_id ?? "") })) }
      : lead,
  );
}
