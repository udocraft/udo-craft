"use client";

import Link from "next/link";
import { useState } from "react";
import { Building2, FileText, Loader2, Mail, MessageCircle, Package, Phone, Plus, User, X } from "lucide-react";
import { Avatar, AvatarFallback } from "@udo/ui";
import { isImage } from "@/components/file-viewer";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { clientHref, clientKey } from "@/lib/leads/links";
import { CHANNELS, fileLabel, initials, mainOrder, nameOf, realEmail, type Conversation } from "../_lib/conversation";
import { OrderProducts } from "./OrderProducts";

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-border/40 px-4 py-3">
      <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function Detail({ icon: Icon, value, label, href }: { icon: React.ElementType; value: string; label?: string; href?: string }) {
  return (
    <div className="flex items-start gap-2.5 py-0.5">
      <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        {href ? (
          <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="block truncate text-xs text-primary hover:underline">{value}</a>
        ) : (
          <p className="truncate text-xs text-foreground/90">{value}</p>
        )}
        {label && <p className="mt-0.5 text-[10px] text-muted-foreground">{label}</p>}
      </div>
    </div>
  );
}

const profileUrl = (channel: string, username: string) =>
  channel === "telegram" ? `https://t.me/${username}` : `https://instagram.com/${username}`;

export function ConversationInfo({
  conversation: c, onClose, onCreateOrder, onOpenFile,
}: {
  conversation: Conversation;
  onClose: () => void;
  onCreateOrder: () => Promise<void>;
  onOpenFile: (url: string) => void;
}) {
  const [creating, setCreating] = useState(false);
  const order = mainOrder(c);
  const data = order?.customer_data ?? {};
  const email = realEmail(data.email);
  const name = nameOf(c);

  return (
    <aside className="absolute inset-0 z-20 flex flex-col overflow-hidden bg-card md:relative md:inset-auto md:z-auto md:w-72 md:shrink-0 md:border-l md:border-border/60">
      <div className="flex shrink-0 items-center justify-between border-b border-border/60 px-4 py-3">
        <span className="text-sm font-semibold">Деталі</span>
        <Button aria-label="Закрити деталі" variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={onClose}>
          <X className="size-4" />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto">
        <div className="flex flex-col items-center border-b border-border/40 px-4 pb-4 pt-5">
          <Avatar className="mb-3 size-14">
            <AvatarFallback className="bg-primary/10 text-lg font-bold text-primary">{initials(name)}</AvatarFallback>
          </Avatar>
          <p className="text-center text-sm font-semibold">{name}</p>
        </div>

        <Section label={`Замовлення (${c.orders.length})`}>
          <div className="space-y-2">
            {c.orders.map((o) => (
              <Link key={o.id} href={`/orders/${o.id}`} className="flex items-center gap-2 rounded-xl border border-border/60 px-3 py-2.5 transition-colors hover:bg-muted/40">
                <Package className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium">№ {o.id.slice(0, 8).toUpperCase()}</span>
                  <span className="block text-[10px] text-muted-foreground">
                    {new Date(o.created_at).toLocaleDateString("uk-UA")}
                    {o.total_amount_cents > 0 && ` · ₴${(o.total_amount_cents / 100).toFixed(0)}`}
                  </span>
                </span>
                <StatusBadge status={o.status} />
              </Link>
            ))}
            <Button
              variant="outline" size="sm" className="w-full" disabled={creating}
              onClick={async () => { setCreating(true); await onCreateOrder(); setCreating(false); }}
            >
              {creating ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
              Створити замовлення
            </Button>
          </div>
        </Section>

        {order && (
          <Section label={c.orders.length > 1 ? `Товари · № ${order.id.slice(0, 8).toUpperCase()}` : "Товари"}>
            <OrderProducts key={order.id} orderId={order.id} />
          </Section>
        )}

        <Section label="Контакти">
          {order && (
            <Link href={clientHref(clientKey(order))} className="mb-2 flex min-h-11 items-center gap-2 rounded-xl border border-border/60 px-3 text-xs font-medium transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <User className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              Картка клієнта
            </Link>
          )}
          {c.identities.map((i) => (
            <Detail
              key={i.channel + i.username}
              icon={MessageCircle}
              value={i.username ? `@${i.username}` : name}
              href={i.username ? profileUrl(i.channel, i.username) : undefined}
              label={i.blocked_at ? `${CHANNELS[i.channel].label} · бота заблоковано` : CHANNELS[i.channel].label}
            />
          ))}
          {data.phone && <Detail icon={Phone} value={data.phone} href={`tel:${data.phone}`} />}
          {email && <Detail icon={Mail} value={email} href={`mailto:${email}`} />}
          {data.company && <Detail icon={Building2} value={data.company} />}
        </Section>

        {data.message && (
          <Section label="Початкове повідомлення">
            <p className="text-xs leading-relaxed text-foreground/80">{data.message}</p>
          </Section>
        )}
        {order?.notes && (
          <Section label="Нотатки">
            <p className="text-xs leading-relaxed text-foreground/80">{order.notes}</p>
          </Section>
        )}
        {!!data.attachments?.length && (
          <Section label={`Вкладення (${data.attachments.length})`}>
            <div className="grid grid-cols-2 gap-2">
              {data.attachments.map((url) =>
                isImage(url) ? (
                  <button key={url} onClick={() => onOpenFile(url)} className="aspect-square overflow-hidden rounded-lg border border-border/60">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={fileLabel(url)} className="size-full object-cover transition-opacity hover:opacity-80" />
                  </button>
                ) : (
                  <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-lg border border-border/60 p-2.5 text-xs text-primary transition-colors hover:bg-muted">
                    <FileText className="size-3.5 shrink-0" />
                    <span className="truncate">{fileLabel(url)}</span>
                  </a>
                ),
              )}
            </div>
          </Section>
        )}
      </div>
    </aside>
  );
}
