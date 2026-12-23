"use client";

import { Globe, Loader2, MessageCircle, Search } from "lucide-react";
import { Avatar, AvatarFallback } from "@udo/ui";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { Channel } from "@/lib/inbox/channel";
import { CHANNELS, initials, nameOf, type Conversation } from "../_lib/conversation";

export type ChannelFilter = Channel | "all";
const FILTERS: ChannelFilter[] = ["all", "web", "telegram", "instagram"];

function preview(c: Conversation): string {
  const last = c.last_message;
  if (!last) return c.orders[0]?.customer_data?.message || "Немає повідомлень";
  const text = last.body || (last.attachments?.length ? "📎 Вкладення" : "");
  return last.sender === "manager" ? `Ви: ${text}` : text;
}

function Row({ conversation: c, active, onSelect }: { conversation: Conversation; active: boolean; onSelect: () => void }) {
  const unread = c.unread > 0 && !active;
  const name = nameOf(c);
  const channels: Channel[] = c.identities.length ? [...new Set(c.identities.map((i) => i.channel))] : ["web"];
  return (
    <button
      onClick={onSelect}
      aria-current={active ? "true" : undefined}
      className={cn(
        "w-full border-b border-border/30 px-3 py-3 text-left transition-colors",
        active ? "border-l-2 border-l-primary bg-primary/5" : unread ? "bg-blue-50/50 hover:bg-blue-50" : "hover:bg-muted/40",
      )}
    >
      <div className="flex items-start gap-2.5">
        <Avatar className="mt-0.5 size-8 shrink-0">
          <AvatarFallback className={cn("text-xs font-semibold", active ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}>
            {initials(name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="mb-0.5 flex items-center justify-between gap-1">
            <p className={cn("truncate text-xs", unread ? "font-semibold text-foreground" : "font-medium text-foreground/90")}>{name}</p>
            <div className="flex shrink-0 items-center gap-1">
              {channels.map((channel) => (
                <Badge key={channel} variant="outline" className={cn("h-4 border-0 px-1 text-[9px] font-semibold", CHANNELS[channel].className)}>
                  {CHANNELS[channel].short}
                </Badge>
              ))}
              <span className="text-[10px] text-muted-foreground">
                {new Date(c.last_activity_at).toLocaleDateString("uk-UA", { day: "numeric", month: "short" })}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <p className={cn("min-w-0 flex-1 truncate text-[11px]", unread ? "text-foreground" : "text-muted-foreground")}>{preview(c)}</p>
            {unread && (
              <span aria-label={`${c.unread} непрочитаних`} className="shrink-0 rounded-full bg-primary px-1.5 text-[10px] font-semibold leading-4 text-primary-foreground">
                {c.unread > 99 ? "99+" : c.unread}
              </span>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}

export function ConversationList({
  conversations, selectedId, loading, hasMore, loadingMore, query, filter, onQuery, onFilter, onSelect, onLoadMore,
}: {
  conversations: Conversation[];
  selectedId: string | null;
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  query: string;
  filter: ChannelFilter;
  onQuery: (value: string) => void;
  onFilter: (value: ChannelFilter) => void;
  onSelect: (conversation: Conversation) => void;
  onLoadMore: () => void;
}) {
  return (
    <aside className={cn("w-full shrink-0 flex-col border-r border-border/60 bg-card md:w-[280px]", selectedId ? "hidden md:flex" : "flex")}>
      <div className="shrink-0 space-y-2 border-b border-border/40 px-3 pb-2 pt-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Пошук розмов..."
            aria-label="Пошук розмов"
            className="h-8 border-none bg-muted/40 pl-8 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-primary/20"
          />
        </div>
        <div className="flex gap-1">
          {FILTERS.map((value) => (
            <button
              key={value}
              onClick={() => onFilter(value)}
              aria-pressed={filter === value}
              className={cn(
                "flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors",
                filter === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {value === "web" && <Globe className="size-3" />}
              {value === "all" ? "Всі" : CHANNELS[value].short}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div aria-busy="true" aria-label="Завантаження розмов">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 border-b border-border/60 px-4 py-3">
                <Skeleton className="size-9 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <EmptyState icon={MessageCircle} title={query ? "Нічого не знайдено" : "Немає розмов"} className="py-12" />
        ) : (
          <>
            {conversations.map((c) => (
              <Row key={c.id} conversation={c} active={c.id === selectedId} onSelect={() => onSelect(c)} />
            ))}
            {hasMore && (
              <div className="p-3">
                <Button variant="outline" size="sm" className="w-full" onClick={onLoadMore} disabled={loadingMore}>
                  {loadingMore && <Loader2 className="size-3.5 animate-spin" />}
                  Показати ще
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
