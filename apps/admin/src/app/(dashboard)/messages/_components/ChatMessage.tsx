"use client";

import { AlertCircle, FileText, Loader2, RotateCcw } from "lucide-react";
import { isImage, isVideo } from "@/components/file-viewer";
import { cn, fmtTime } from "@/lib/utils";
import { CHANNELS, fileLabel, isStatusNote, type Message } from "../_lib/conversation";

const STUCK_MS = 2 * 60_000;

function Attachment({ url, own, onOpen }: { url: string; own: boolean; onOpen: (url: string) => void }) {
  if (isImage(url)) {
    return (
      <button onClick={() => onOpen(url)} className="block overflow-hidden rounded-xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={fileLabel(url)} className="w-full max-w-[200px] object-cover transition-opacity hover:opacity-90" />
      </button>
    );
  }
  if (isVideo(url)) {
    return (
      <button onClick={() => onOpen(url)} aria-label="Відкрити відео" className="relative block">
        <video src={url} className="w-full max-w-[200px] rounded-xl" muted />
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex size-8 items-center justify-center rounded-full bg-black/40 text-xs text-white">▶</span>
        </span>
      </button>
    );
  }
  if (/\.(ogg|mp3|m4a|aac|wav)(\?|$)/i.test(url)) return <audio src={url} controls className="max-w-[220px]" />;
  return (
    <button
      onClick={() => onOpen(url)}
      className={cn(
        "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors",
        own ? "border-primary-foreground/20 text-primary-foreground/80 hover:bg-primary-foreground/10" : "border-border text-foreground hover:bg-background",
      )}
    >
      <FileText className="size-3.5 shrink-0" />
      <span className="max-w-[140px] truncate">{fileLabel(url)}</span>
    </button>
  );
}

export function ChatMessage({
  message: m, showChannel, retrying, onRetry, onOpenFile,
}: {
  message: Message;
  showChannel: boolean;
  retrying: boolean;
  onRetry: (message: Message) => void;
  onOpenFile: (url: string) => void;
}) {
  if (isStatusNote(m)) {
    return (
      <div className="flex items-center gap-3 py-0.5">
        <div className="h-px flex-1 bg-border/40" />
        <span className="px-1 text-center text-[10px] text-muted-foreground">{m.body} · {fmtTime(m.created_at)}</span>
        <div className="h-px flex-1 bg-border/40" />
      </div>
    );
  }
  const own = m.sender === "manager";
  const stuck = m.delivery_status === "sending" && Date.now() - Date.parse(m.created_at) > STUCK_MS;
  const failed = m.delivery_status === "failed" || stuck;
  const channel = m.channel === "telegram" || m.channel === "instagram" ? m.channel : "web";
  return (
    <div className={cn("flex flex-col gap-0.5", own ? "items-end" : "items-start")}>
      <div className={cn("flex items-end gap-1.5", own ? "flex-row-reverse" : "flex-row")}>
        <div className={cn("max-w-[80%] rounded-2xl px-3.5 py-2.5 md:max-w-sm", own ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-muted")}>
          {m.body && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{m.body}</p>}
          {!!m.attachments?.length && (
            <div className={cn("gap-1.5", m.body && "mt-2", m.attachments.length > 1 ? "grid grid-cols-2" : "flex")}>
              {m.attachments.map((url) => <Attachment key={url} url={url} own={own} onOpen={onOpenFile} />)}
            </div>
          )}
        </div>
        <span className="flex shrink-0 items-center gap-1 pb-0.5 text-[10px] text-muted-foreground">
          {fmtTime(m.created_at)}
          {showChannel && ` · ${m.channel === "email" ? "Email" : CHANNELS[channel].label}`}
          {own && m.delivery_status === "sending" && !stuck && <Loader2 aria-label="Надсилається" className="size-3 animate-spin" />}
        </span>
      </div>
      {own && failed && (
        <p role="alert" className="flex max-w-sm items-center gap-1.5 text-[11px] text-destructive">
          <AlertCircle className="size-3 shrink-0" />
          <span>Не доставлено{m.delivery_error ? `: ${m.delivery_error}` : ""}</span>
          <button onClick={() => onRetry(m)} disabled={retrying} className="inline-flex shrink-0 items-center gap-1 font-medium underline underline-offset-2 disabled:opacity-50">
            {retrying ? <Loader2 className="size-3 animate-spin" /> : <RotateCcw className="size-3" />}
            Повторити
          </button>
        </p>
      )}
    </div>
  );
}
