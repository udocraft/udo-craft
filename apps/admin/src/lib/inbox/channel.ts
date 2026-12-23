export type ExternalChannel = "telegram" | "instagram";
export type Channel = ExternalChannel | "web";

/** Where a reply goes: the requested channel, else the one the client last wrote from. */
export function pickChannel(requested: Channel | undefined, last: string | null, identities: { channel: ExternalChannel }[]): Channel {
  const has = (channel: string) => identities.some((i) => i.channel === channel);
  if (requested) return requested;
  if (last && has(last)) return last as Channel;
  if (last) return "web";
  return has("telegram") ? "telegram" : has("instagram") ? "instagram" : "web";
}
