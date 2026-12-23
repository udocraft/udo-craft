"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ChevronsUpDown, Info, Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";
import { canTransitionLead, LEAD_STATUS_LABELS, LEAD_STATUSES } from "@udo/shared";
import { Avatar, AvatarFallback } from "@udo/ui";
import { DashboardPage } from "@/components/dashboard-page";
import { EmptyState } from "@/components/empty-state";
import { FileViewer } from "@/components/file-viewer";
import { STATUS_CONFIG, StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { updateLeadStatus } from "@/lib/leads/status";
import { playNotificationTone } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { ChatMessage } from "./_components/ChatMessage";
import { Composer } from "./_components/Composer";
import { ConversationInfo } from "./_components/ConversationInfo";
import { ConversationList, type ChannelFilter } from "./_components/ConversationList";
import { initials, mainOrder, nameOf, subtitleOf, type Conversation, type Message } from "./_lib/conversation";

const PAGE = 100;
/** Realtime normally delivers updates; this covers a dropped connection. */
const POLL_MS = 5000;

async function loadConversations(params: Record<string, string>): Promise<Conversation[]> {
  const res = await fetch(`/api/conversations?${new URLSearchParams(params)}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const newestFirst = (list: Conversation[]) =>
  [...list].sort((a, b) => Date.parse(b.last_activity_at) - Date.parse(a.last_activity_at));

const upsert = (list: Message[], message: Message) =>
  list.some((m) => m.id === message.id) ? list.map((m) => (m.id === message.id ? message : m)) : [...list, message];

export default function MessagesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createClient(), []);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery] = useDebounce(query.trim(), 300);
  const [filter, setFilter] = useState<ChannelFilter>("all");
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);

  const selectedId = selected?.id ?? null;
  const selectedIdRef = useRef<string | null>(null);
  selectedIdRef.current = selectedId;
  const scrollRef = useRef<HTMLDivElement>(null);
  const shownCount = useRef(0);

  const listParams = useMemo(
    () => ({ ...(debouncedQuery ? { q: debouncedQuery } : {}), ...(filter !== "all" ? { channel: filter } : {}) }),
    [debouncedQuery, filter],
  );
  const listParamsRef = useRef(listParams);
  listParamsRef.current = listParams;

  // ── List ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    let alive = true;
    setLoading(true);
    loadConversations(listParams)
      .then((list) => {
        if (!alive) return;
        setConversations(list);
        setHasMore(list.length === PAGE);
      })
      .catch(() => { if (alive) toast.error("Не вдалося завантажити розмови"); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [listParams]);

  const loadMore = async () => {
    const last = conversations.at(-1);
    if (!last) return;
    setLoadingMore(true);
    try {
      const more = await loadConversations({ ...listParams, before: last.last_activity_at });
      setConversations((prev) => [...prev, ...more.filter((c) => !prev.some((p) => p.id === c.id))]);
      setHasMore(more.length === PAGE);
    } catch { toast.error("Не вдалося завантажити розмови"); }
    setLoadingMore(false);
  };

  /** Reloads one conversation, so its preview, unread count and orders are current. */
  const refresh = useCallback(async (id: string) => {
    const fresh = (await loadConversations({ id }).catch(() => []))[0];
    if (!fresh) return;
    if (selectedIdRef.current === id) setSelected(fresh);
    setConversations((prev) => {
      const known = prev.some((c) => c.id === id);
      // A new conversation joins the list only when no search or filter could exclude it.
      if (!known && Object.keys(listParamsRef.current).length) return prev;
      return newestFirst(known ? prev.map((c) => (c.id === id ? fresh : c)) : [fresh, ...prev]);
    });
  }, []);

  // Links from an order or a notification open one conversation directly.
  const linkedConversation = searchParams.get("conversationId");
  const linkedLead = searchParams.get("leadId");
  useEffect(() => {
    if (!linkedConversation && !linkedLead) return;
    loadConversations(linkedConversation ? { id: linkedConversation } : { lead_id: linkedLead! })
      .then(([found]) => { if (found) setSelected(found); else toast.error("Розмову не знайдено"); })
      .catch(() => toast.error("Не вдалося відкрити розмову"));
  }, [linkedConversation, linkedLead]);

  // ── Chat ──────────────────────────────────────────────────────────────────

  const loadMessages = useCallback(async (id: string) => {
    const res = await fetch(`/api/messages?conversation_id=${id}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const list = (await res.json()) as Message[];
    if (selectedIdRef.current === id) setMessages(list);
  }, []);

  useEffect(() => {
    setMessages([]);
    shownCount.current = 0;
    if (!selectedId) return;
    setLoadingMessages(true);
    loadMessages(selectedId)
      .then(() => setConversations((prev) => prev.map((c) => (c.id === selectedId ? { ...c, unread: 0 } : c))))
      .catch(() => toast.error("Не вдалося завантажити повідомлення"))
      .finally(() => { if (selectedIdRef.current === selectedId) setLoadingMessages(false); });
    const timer = window.setInterval(() => { loadMessages(selectedId).catch(() => {}); }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [selectedId, loadMessages]);

  useEffect(() => {
    if (messages.length > shownCount.current) {
      const box = scrollRef.current;
      box?.scrollTo({ top: box.scrollHeight, behavior: shownCount.current ? "smooth" : "auto" });
    }
    shownCount.current = messages.length;
  }, [messages]);

  useEffect(() => {
    const onMessage = (payload: { eventType: string; new: Message }) => {
      const message = payload.new;
      const open = selectedIdRef.current === message.conversation_id;
      if (open) setMessages((prev) => upsert(prev, message));
      if (payload.eventType !== "INSERT") return;
      if (message.sender === "client") playNotificationTone();
      // Reading marks the client's message as read before the counter is loaded.
      const read = open ? loadMessages(message.conversation_id).catch(() => {}) : Promise.resolve();
      void read.then(() => refresh(message.conversation_id));
    };
    const channel = supabase
      .channel("admin-messages-rt")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, onMessage)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, onMessage)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "leads" }, (payload: { new: { conversation_id?: string } }) => {
        if (payload.new.conversation_id) void refresh(payload.new.conversation_id);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [supabase, refresh, loadMessages]);

  // ── Actions ───────────────────────────────────────────────────────────────

  const order = selected ? mainOrder(selected) : undefined;

  const changeStatus = async (status: string) => {
    if (!selected || !order || order.status === status) return;
    try {
      // The server checks the move, writes the note and tells the client on Telegram.
      await updateLeadStatus(order.id, order.status, status);
      await Promise.all([refresh(selected.id), loadMessages(selected.id)]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Помилка зміни статусу");
    }
  };

  const createOrder = async () => {
    if (!selected) return;
    const res = await fetch(`/api/conversations/${selected.id}/order`, { method: "POST" });
    if (!res.ok) { toast.error("Не вдалося створити замовлення"); return; }
    router.push(`/orders/${(await res.json()).id}`);
  };

  const onSent = (message: Message) => {
    if (selectedIdRef.current === message.conversation_id) setMessages((prev) => upsert(prev, message));
    void refresh(message.conversation_id);
  };

  const retry = async (message: Message) => {
    setRetryingId(message.id);
    const res = await fetch(`/api/messages/${message.id}/retry`, { method: "POST" });
    const body = await res.json().catch(() => null);
    if (res.ok) onSent(body);
    else toast.error(body?.error ?? "Не вдалося надіслати");
    setRetryingId(null);
  };

  const firstMessage = order?.customer_data?.message;
  const severalChannels = new Set(messages.map((m) => m.channel ?? "web")).size > 1;

  return (
    <DashboardPage title="Повідомлення" className="h-dvh" contentClassName="overflow-hidden">
      {viewerUrl && <FileViewer url={viewerUrl} onClose={() => setViewerUrl(null)} />}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <ConversationList
          conversations={conversations} selectedId={selectedId} loading={loading} hasMore={hasMore} loadingMore={loadingMore}
          query={query} filter={filter} onQuery={setQuery} onFilter={setFilter} onSelect={setSelected} onLoadMore={loadMore}
        />

        {selected ? (
          <div className="relative flex min-w-0 flex-1 overflow-hidden">
            <div className="flex min-w-0 flex-1 flex-col bg-background">
              <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-border/60 bg-card px-3">
                <button
                  aria-label="До списку розмов"
                  className="flex size-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-muted md:hidden"
                  onClick={() => { setSelected(null); setShowInfo(false); }}
                >
                  <ArrowLeft className="size-4" />
                </button>
                <Avatar className="size-8 shrink-0">
                  <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">{initials(nameOf(selected))}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold leading-tight">{nameOf(selected)}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{subtitleOf(selected)}</p>
                </div>
                {order && (
                  <DropdownMenu>
                    <DropdownMenuTrigger aria-label="Змінити статус замовлення" className="flex cursor-pointer items-center gap-1 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary">
                      <StatusBadge status={order.status} />
                      <ChevronsUpDown className="size-3 text-muted-foreground" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {LEAD_STATUSES.filter((s) => s !== order.status && canTransitionLead(order.status, s)).map((s) => (
                        <DropdownMenuItem key={s} onClick={() => changeStatus(s)} className="gap-2 text-xs">
                          <span className={cn("size-2 shrink-0 rounded-full", STATUS_CONFIG[s]?.dot)} />
                          {LEAD_STATUS_LABELS[s]}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                <Button aria-label="Деталі" aria-pressed={showInfo} variant={showInfo ? "secondary" : "ghost"} size="icon-sm" className={cn(showInfo && "text-primary")} onClick={() => setShowInfo((v) => !v)}>
                  <Info className="size-4" />
                </Button>
              </div>

              <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-5">
                {loadingMessages && !messages.length ? (
                  <div className="flex justify-center py-10"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
                ) : (
                  <>
                    {firstMessage && (
                      <div className="max-w-[80%] rounded-2xl rounded-bl-sm border border-border/40 bg-muted/60 px-3.5 py-2.5 md:max-w-sm">
                        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Початкове повідомлення</p>
                        <p className="text-sm leading-relaxed">{firstMessage}</p>
                      </div>
                    )}
                    {messages.map((m) => (
                      <ChatMessage key={m.id} message={m} showChannel={severalChannels} retrying={retryingId === m.id} onRetry={retry} onOpenFile={setViewerUrl} />
                    ))}
                  </>
                )}
              </div>

              <Composer key={selected.id} conversation={selected} onSent={onSent} />
            </div>
            {showInfo && <ConversationInfo conversation={selected} onClose={() => setShowInfo(false)} onCreateOrder={createOrder} onOpenFile={setViewerUrl} />}
          </div>
        ) : (
          <div className="hidden flex-1 items-center justify-center bg-muted/10 md:flex">
            <EmptyState icon={MessageCircle} title="Оберіть розмову" description="Натисніть на контакт зліва, щоб відкрити чат" />
          </div>
        )}
      </div>
    </DashboardPage>
  );
}
