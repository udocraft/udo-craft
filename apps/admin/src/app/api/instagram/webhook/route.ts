import { NextRequest, NextResponse } from "next/server";
import { secretsMatch } from "@/lib/security/webhook-auth";
import { validInstagramSignature } from "@/lib/inbox/instagram-api";
import { handleInstagramEvent, type InstagramEvent } from "@/lib/inbox/instagram-inbox";

export const maxDuration = 60;

// GET /api/instagram/webhook — Meta checks the address once, when the webhook is saved.
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const expected = process.env.INSTAGRAM_VERIFY_TOKEN;
  if (!expected || params.get("hub.mode") !== "subscribe" || !secretsMatch(params.get("hub.verify_token"), expected)) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  return new NextResponse(params.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } });
}

// POST /api/instagram/webhook — messages of the Instagram account. Always needs a valid signature.
export async function POST(request: NextRequest) {
  const secret = process.env.INSTAGRAM_APP_SECRET;
  if (!secret) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const raw = await request.text();
  if (!validInstagramSignature(raw, request.headers.get("x-hub-signature-256"), secret)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let failed = false;
  const payload = JSON.parse(raw) as { object?: string; entry?: { messaging?: InstagramEvent[] }[] };
  if (payload.object === "instagram") {
    for (const event of (payload.entry ?? []).flatMap((entry) => entry.messaging ?? [])) {
      try {
        await handleInstagramEvent(event);
      } catch (err) {
        failed = true;
        console.error("[instagram] event failed:", err instanceof Error ? err.message : "unknown error");
      }
    }
  }
  // Meta repeats the whole batch after an error. Messages already stored are skipped.
  return NextResponse.json({ ok: !failed }, { status: failed ? 500 : 200 });
}
