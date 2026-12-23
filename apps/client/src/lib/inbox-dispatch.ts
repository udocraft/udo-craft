const TIMEOUT_MS = 3000;

/**
 * Shows a new website message in the team's Telegram group. The message is already saved
 * and visible in the admin, so a failure here never fails the customer's request.
 */
export async function notifyTeam(messageId: string): Promise<void> {
  const adminUrl = process.env.ADMIN_APP_URL;
  const secret = process.env.INBOX_DISPATCH_SECRET;
  if (!adminUrl || !secret) return;
  try {
    const res = await fetch(`${adminUrl.replace(/\/$/, "")}/api/inbox/dispatch`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: JSON.stringify({ message_id: messageId }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) console.error("Team not notified: HTTP", res.status);
  } catch (err) {
    console.error("Team not notified:", err instanceof Error ? err.message : "unknown error");
  }
}
