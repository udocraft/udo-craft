"use client";

import { useState } from "react";
import { FileText, Loader2, Paperclip, Send, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { pickChannel, type Channel } from "@/lib/inbox/channel";
import { CHANNELS, channelsOf, channelWarning, type Conversation, type Message } from "../_lib/conversation";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

async function errorOf(res: Response, fallback: string) {
  const body = await res.json().catch(() => null);
  return typeof body?.error === "string" ? body.error : fallback;
}

/** Mount with key={conversation.id}, so a draft never moves to another client. */
export function Composer({ conversation: c, onSent }: { conversation: Conversation; onSent: (message: Message) => void }) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [linking, setLinking] = useState(false);
  const [chosen, setChosen] = useState<Channel | undefined>();

  const channels = channelsOf(c);
  const channel = pickChannel(chosen, c.last_client_channel, c.identities);
  const warning = channelWarning(c, channel);
  const canLink = c.orders.length > 0 && !c.identities.some((i) => i.channel === "telegram");
  const empty = !text.trim() && !files.length;

  const addFiles = (incoming: File[]) => {
    const valid = incoming.filter((f) => {
      if (f.size <= MAX_FILE_SIZE) return true;
      toast.error(`"${f.name}" перевищує 10 МБ`);
      return false;
    });
    if (valid.length) setFiles((prev) => [...prev, ...valid].slice(0, 10));
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const pasted = Array.from(e.clipboardData.files);
    const svg = e.clipboardData.getData("text/plain");
    if (!pasted.length && svg.trimStart().startsWith("<svg")) {
      pasted.push(new File([svg], "pasted-image.svg", { type: "image/svg+xml" }));
    }
    if (!pasted.length) return;
    e.preventDefault();
    addFiles(pasted);
  };

  const send = async () => {
    if (empty || sending) return;
    setSending(true);
    try {
      let attachments: string[] = [];
      if (files.length) {
        const form = new FormData();
        files.forEach((f) => form.append("files", f));
        const upload = await fetch("/api/upload", { method: "POST", body: form });
        if (!upload.ok) throw new Error(await errorOf(upload, "Не вдалося завантажити файл"));
        attachments = (await upload.json()).results.map((r: { url: string }) => r.url);
      }
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversation_id: c.id, channel, body: text.trim(), attachments }),
      });
      if (!res.ok) throw new Error(await errorOf(res, "Помилка відправки"));
      onSent(await res.json());
      setText("");
      setFiles([]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Помилка відправки");
    } finally {
      setSending(false);
    }
  };

  const insertTelegramLink = async () => {
    setLinking(true);
    const res = await fetch(`/api/conversations/${c.id}/telegram-link`, { method: "POST" });
    if (res.ok) {
      const { url } = await res.json();
      setText((prev) => `${prev}${prev ? "\n" : ""}Стежте за замовленням у Telegram: ${url}`);
    } else toast.error(await errorOf(res, "Не вдалося створити посилання"));
    setLinking(false);
  };

  return (
    <div className="shrink-0 space-y-2 border-t border-border/60 bg-card px-3 py-3">
      {warning && (
        <p className="flex items-start gap-1.5 text-xs text-amber-800">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          {warning}
        </p>
      )}
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 pb-1">
          {files.map((f, i) => (
            <div key={i} className="flex max-w-48 items-center gap-1.5 rounded-lg border border-border bg-muted py-1 pl-2 pr-1 text-[11px]">
              <FileText className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate">{f.name}</span>
              <button aria-label={`Прибрати ${f.name}`} onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))} className="rounded p-1 hover:bg-background">
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="flex items-end gap-2">
        <label className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors focus-within:ring-2 focus-within:ring-primary hover:bg-muted hover:text-foreground">
          <input
            type="file" multiple aria-label="Додати файли" className="sr-only"
            accept="image/*,video/*,.pdf,.doc,.docx,.svg,.ai,.eps,.psd,.zip"
            onChange={(e) => { addFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }}
          />
          <Paperclip className="size-4" />
        </label>
        <Textarea
          rows={1}
          aria-label="Відповідь клієнту"
          placeholder="Напишіть відповідь..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }}
          onPaste={handlePaste}
          disabled={sending}
          className="max-h-32 min-h-9 flex-1 resize-none py-2 text-sm"
        />
        <Button aria-label="Надіслати" onClick={send} disabled={sending || empty} size="icon" className="size-9 shrink-0">
          {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        {channels.length > 1 ? (
          <label className="flex items-center gap-1.5">
            Надіслати через
            <select value={channel} onChange={(e) => setChosen(e.target.value as Channel)} className="rounded-md border border-border bg-background px-1.5 py-1 text-[11px] text-foreground">
              {channels.map((value) => <option key={value} value={value}>{CHANNELS[value].label}</option>)}
            </select>
          </label>
        ) : (
          <span>Надіслати через: {CHANNELS[channel].label}</span>
        )}
        {canLink && (
          <button onClick={insertTelegramLink} disabled={linking} className="font-medium text-primary hover:underline disabled:opacity-50">
            Додати посилання на Telegram
          </button>
        )}
      </div>
    </div>
  );
}
