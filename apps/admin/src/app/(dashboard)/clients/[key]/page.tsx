"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowRight, Building2, Calendar, ExternalLink, Loader2, Mail, MessageCircle, Phone, Users } from "lucide-react";
import { toast } from "sonner";
import { TypedDeleteDialog } from "@/components/bulk-actions";
import { usePermission } from "@/components/permissions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LinkButton } from "@/components/link-button";
import { AdminSection, AdminTablePanel } from "@/components/admin-layout";
import { InfoRow, StatRow } from "@/components/detail-bits";
import { DetailPage } from "@/components/page-templates";
import { StatusBadge } from "@/components/status-badge";
import { fmtDate, fmtMoney } from "@/lib/utils";
import { chatHref, newOrderHref, orderHref } from "@/lib/leads/links";
import { clientHref, deleteClient, findClient, useClients } from "../_lib/clients";

const TABS = [
  { key: "overview", label: "Профіль" },
  { key: "orders", label: "Замовлення" },
  { key: "activity", label: "Активність" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default function ClientPage() {
  const { key: rawKey } = useParams<{ key: string }>();
  const key = decodeURIComponent(rawKey);
  const router = useRouter();
  const { clients, loading } = useClients();
  const [tab, setTab] = useState<Tab>("overview");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const canDelete = usePermission("orders.delete");
  const client = findClient(clients, key);

  if (loading || !client) {
    return (
      <DetailPage title={loading ? "Клієнт" : "Клієнта не знайдено"} backHref="/clients">
        {loading ? <div className="flex h-48 items-center justify-center"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div> : <p className="text-sm text-muted-foreground">Можливо, його записи вже видалено.</p>}
      </DetailPage>
    );
  }

  const remove = async () => {
    try {
      await deleteClient(client);
      toast.success("Клієнта видалено");
      router.push("/clients");
    } catch {
      toast.error("Не вдалося видалити всі замовлення клієнта. Оновіть сторінку й перевірте.");
    }
  };

  const copyContact = async () => {
    try {
      await navigator.clipboard.writeText([client.name, client.company, client.email, client.phone, client.social_channel].filter(Boolean).join("\n"));
      toast.success("Контакти скопійовано");
    } catch {
      toast.error("Не вдалося скопіювати");
    }
  };

  const firstLead = client.leads[0];

  return (
    <DetailPage
      title={client.name}
      subtitle={client.email || client.phone}
      status={<Badge variant={client.keycrmOrders > 0 ? "info" : "outline"} className="text-[10px] normal-case tracking-normal">{client.keycrmOrders > 0 ? "KeyCRM" : "Вручну"}</Badge>}
      backHref="/clients"
      breadcrumbs={[{ label: "Клієнти", href: "/clients" }, { label: client.name }]}
      tabs={TABS.map((t) => (t.key === "orders" && client.ordersCount > 0 ? { ...t, label: `${t.label} (${client.ordersCount})` } : t))}
      tab={tab}
      onTabChange={setTab}
      actions={
        <>
          <Button variant="outline" size="sm" onClick={copyContact}>Копіювати контакт</Button>
          {firstLead && <LinkButton href={chatHref(firstLead.id)} variant="outline" size="sm"><MessageCircle className="size-3.5" />Чат</LinkButton>}
          {canDelete && <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteOpen(true)}>Видалити</Button>}
          <LinkButton href={`${clientHref(client.key)}/edit`} variant="outline" size="sm">Редагувати</LinkButton>
          <LinkButton href={firstLead ? newOrderHref(firstLead.id) : "/orders/new"} size="sm">Нове замовлення</LinkButton>
        </>
      }
    >
      {tab === "overview" && (
        <>
          <StatRow stats={[
            { label: "Замовлень", value: String(client.ordersCount) },
            { label: "Витрачено", value: fmtMoney(client.totalSpent) },
            { label: "Оплачено", value: fmtMoney(client.paidTotal) },
          ]} />
          <AdminSection title="Контакти">
            <AdminTablePanel className="space-y-3 p-4">
              {client.phone && <InfoRow icon={Phone} value={client.phone} href={`tel:${client.phone}`} />}
              {client.email && <InfoRow icon={Mail} value={client.email} href={`mailto:${client.email}`} />}
              {client.company && <InfoRow icon={Building2} value={client.company} />}
              {client.social_channel && <InfoRow icon={ExternalLink} value={client.social_channel} />}
              {client.lastManager && <InfoRow icon={Users} value={client.lastManager} label="Менеджер" />}
              <InfoRow icon={Calendar} value={fmtDate(client.lastOrderAt)} label="Останнє замовлення" />
            </AdminTablePanel>
          </AdminSection>
        </>
      )}

      {tab === "orders" && (
        <AdminSection title="Замовлення">
          {client.leads.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Замовлень немає</p>
          ) : (
            <div className="space-y-3">
              {client.leads.map((lead) => (
                <AdminTablePanel key={lead.id}>
                  <Link href={orderHref(lead.id)} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/30">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold">{fmtMoney(lead.total_amount_cents)}</span>
                        {lead.customer_data?.keycrm_id && <span className="font-mono text-[10px] text-muted-foreground">#{lead.customer_data.keycrm_id}</span>}
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{fmtDate(lead.created_at)}</p>
                    </div>
                    <StatusBadge status={lead.status} />
                    <ArrowRight className="size-3.5 shrink-0 text-muted-foreground/40" />
                  </Link>
                </AdminTablePanel>
              ))}
            </div>
          )}
        </AdminSection>
      )}

      {tab === "activity" && (
        <AdminSection title="Активність">
          <div className="relative space-y-0 pl-4">
            <div className="absolute bottom-0 left-[7px] top-1 w-px bg-border/60" />
            {client.leads.slice(0, 12).map((lead) => (
              <Link key={lead.id} href={orderHref(lead.id)} className="relative block rounded pb-4 last:pb-0 hover:text-primary">
                <div className="absolute -left-[13px] top-1.5 size-2 rounded-full bg-primary ring-2 ring-background" />
                <p className="text-xs font-semibold">{fmtMoney(lead.total_amount_cents)}</p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">{fmtDate(lead.created_at)}</p>
                <div className="mt-1"><StatusBadge status={lead.status} className="h-4 px-1.5 text-[9px]" /></div>
              </Link>
            ))}
          </div>
        </AdminSection>
      )}
      <TypedDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Видалити клієнта «${client.name}»?`}
        description={`Разом із ним назавжди зникнуть усі його замовлення: ${client.leads.length}. Повідомлення й записи про оплати залишаться. Скасувати не можна.`}
        onConfirm={remove}
      />
    </DetailPage>
  );
}
