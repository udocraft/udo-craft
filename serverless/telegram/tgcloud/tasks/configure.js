import { kv } from 'sdk';

// Run once per bot with `run.mjs <bot> configure`. Keeps the secret out of the code.
export default async function ({ url, secret }) {
  if (!/^https:\/\//.test(url ?? '') || !secret) throw new Error('An https url and a secret are required');
  await kv.set('relay', { url, secret });
  return { configured: url };
}
