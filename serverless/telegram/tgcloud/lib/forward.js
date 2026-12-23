import { fetch, kv, tasks } from 'sdk';

// 15 s, 30 s, 1 min … then hourly: about 13 hours in all.
const MAX_ATTEMPTS = 20;
const delayFor = (attempt) => Math.min(15 * 2 ** attempt, 3600);

/**
 * Hands one update to the U:DO inbox. If the inbox is down, the update waits in the task
 * queue. The inbox stores each message once, so sending an update twice does no harm.
 */
export async function forward(update, attempt = 0) {
  let problem;
  try {
    const relay = await kv.get('relay');
    if (!relay) throw new Error('relay is not configured');
    const res = await fetch(relay.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': relay.secret },
      body: JSON.stringify(update),
    });
    if (res.ok) return;
    problem = `HTTP ${res.status}`;
  } catch (e) {
    problem = e.message;
  }
  if (attempt >= MAX_ATTEMPTS) {
    console.error('update given up', { update_id: update.update_id, problem });
    return;
  }
  console.warn('update will be sent again', { update_id: update.update_id, attempt, problem });
  await tasks.enqueue('forward', { update, attempt: attempt + 1 }, { delay: delayFor(attempt) });
}
