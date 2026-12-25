# Deployment Guide

## TL;DR — How to deploy

```bash
git push origin main     # → production (both apps)
git push origin develop  # → staging preview (both apps)
```

That's it. Vercel's GitHub integration handles everything automatically.

---

## How it works

Both `udo-craft-admin` and `udo-craft-client` are connected to the `andriihukco/udo-craft` GitHub repo on Vercel. Every push to `main` triggers a production build for both. Every push to `develop` triggers a preview build.

GitHub Actions does not deploy: `.github/workflows/ci.yml` only runs checks and needs no `VERCEL_*` secrets. Vercel does not wait for those checks, so merge only when they are green.

### Vercel project settings (already configured — don't change)

Both projects are configured identically:

| Setting | Value |
|---|---|
| Root Directory | `apps/admin` or `apps/client` |
| Include files outside root | ON (required for monorepo) |
| Install command | `cd ../.. && npm install --legacy-peer-deps` |
| Build command | `cd ../.. && npm run build:admin` (or `:client`) |
| Output directory | `.next` |
| Framework | Next.js |

---

## Branch workflow

```
feature/my-thing  ──PR──►  develop  ──PR──►  main
   (local)                (staging)         (production)
```

### Starting a new feature or fix

```bash
# Always branch from develop, not main
git checkout develop
git pull origin develop
git checkout -b feature/my-feature   # or fix/my-fix
```

### Working and committing

```bash
git add .
git commit --no-verify -m "feat: describe what you did"
# --no-verify is safe here — the pre-commit hook only blocks .env files,
# which are already gitignored. Use it to avoid husky shell env issues.
git push origin feature/my-feature
```

### Getting to staging (via gh CLI)

```bash
# Write PR body to a temp file to avoid shell quoting issues with special chars
cat > pr-body.md << 'EOF'
Brief description of what changed and why.
EOF

gh pr create \
  --base develop \
  --head feature/my-feature \
  --title "feat: describe what you did" \
  --body-file pr-body.md

rm pr-body.md

# Merge when CI is green
gh pr merge <PR_NUMBER> --merge --delete-branch
```

CI runs automatically on PR open: type-check + lint. Merging triggers Vercel staging preview deploy.

### Getting to production (via gh CLI)

```bash
cat > pr-body.md << 'EOF'
Staging verified. Promoting to production.
EOF

gh pr create \
  --base main \
  --head develop \
  --title "feat: describe what you did" \
  --body-file pr-body.md

rm pr-body.md

# After reviewing staging preview
gh pr merge <PR_NUMBER> --merge
```

Merging to `main` triggers Vercel production deploy for both apps automatically.

**Never push directly to `main`.**

---

## Environments

| Environment | Branch | Admin URL | Client URL | Supabase |
|---|---|---|---|---|
| Production | `main` | `admin.u-do-craft.store` | `u-do-craft.store` | Production project |
| Staging | `develop` | Vercel preview URL | Vercel preview URL | `udocraft-dev` project |
| Local | — | `localhost:3001` | `localhost:3000` | Either project |

---

## Environment Variables

Set in Vercel dashboard → Project → Settings → Environment Variables.

Use "Production" environment for `main` branch values, "Preview" for staging (`udocraft-dev` credentials).

### Admin (`udo-craft-admin`)

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (public) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-only, never expose) |
| `NEXT_PUBLIC_APP_URL` | `https://admin.u-do-craft.store` |
| `NEXT_PUBLIC_CLIENT_URL` | `https://u-do-craft.store` (links from the bot to the shop) |
| `TELEGRAM_SERVERLESS` | `true` when the bots run on Telegram Serverless |
| `TELEGRAM_MINI_APP_URL` | Optional. Adds a Mini App button to the client bot |
| `INSTAGRAM_HUMAN_AGENT` | Optional. `true` only after Meta approves the Human Agent feature |
| `INBOX_DISPATCH_SECRET` | Random string, the same in admin and client |
| `CRON_SECRET` | Random string. Vercel sends it with the scheduled jobs: Instagram token renewal and the payment check |
| `RESEND_WEBHOOK_SECRET` | Required in production. Svix signing secret from Resend; inbound email is rejected without it |
| `OTP_PEPPER` | Required. Random 32+ byte secret used to hash password-reset codes |
| `IMAGE_PROXY_ALLOWED_HOSTS` | Optional. Comma-separated hosts for the admin image proxy. Empty uses the storefront default: `*.supabase.co,images.unsplash.com,*.keycrm.app` |
| `ADMIN_BOOTSTRAP_EMAILS` | Optional. Comma-separated emails granted admin once verified |
| `NEXT_PUBLIC_SENTRY_DSN` | Optional — from sentry.io |

### Client (`udo-craft-client`)

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (public) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-only) |
| `NEXT_PUBLIC_APP_URL` | `https://u-do-craft.store` |
| `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` | Client bot name without `@`. Needs a new build after a change |
| `ADMIN_APP_URL` | `https://admin.u-do-craft.store` |
| `INBOX_DISPATCH_SECRET` | The same value as in admin |
| `OTP_PEPPER` | Required. Same role as in admin: hashes password-reset codes |
| `NEXT_PUBLIC_SENTRY_DSN` | Optional — from sentry.io |

---

## Integrations (payments, delivery, KeyCRM, Telegram, Instagram)

Keys are pasted in the admin: **Налаштування → Інтеграції**. Only administrators see this list.
Keys are stored encrypted in Supabase Vault, and the browser never gets them back.
For each integration: paste the keys → **Зберегти й перевірити** → turn the switch on. The switch
stays locked until the check passes.

Old variables (`TELEGRAM_BOT_TOKEN`, `INSTAGRAM_ACCESS_TOKEN`, `KEYCRM_API_KEY` and the like) still
work until keys are saved in the admin. After that they can be removed.

Before the first deploy, apply `20261223000000_multichannel_inbox.sql` and then
`20261224000000_integrations_and_payments.sql`. Apply them **before** deploying the apps.

### Card payments

One payment system is live at a time. Turning on the second turns the first off. A manager opens an
order → **Оплата карткою** → sends a link for the full amount, a 50% deposit or another amount.
The order becomes paid only after our server gets the status and amount from the bank.

**monobank**: paste the acquiring token from web.monobank.ua. For fiscal receipts connect ПРРО in
the monobank cabinet; the order's items are sent with each payment.

**Portmone**: paste the Payee ID, login, password and signature key from your Portmone manager. Ask
the manager to turn on JSON notifications to `https://u-do-craft.store/api/payments/webhook`.
Portmone payments need a separate fiscal solution.

If a notification is lost, the payment is found when the customer returns to the page, when a
manager presses **Оновити**, or by the daily check at 04:00 UTC (needs `CRON_SECRET`).

### Nova Poshta

Paste the API key, then choose the branch you send from. **Створити ТТН** on the order page creates
a real waybill. It can be deleted there until the parcel is handed over.

### KeyCRM

Paste the API key. Orders are only imported from KeyCRM; website orders are not sent there.

### Telegram

1. Create two bots in @BotFather: one for clients and one for the team. For the team bot turn
   **Bot Settings → Group Privacy** off, otherwise it does not see replies in the group.
2. Paste both tokens and turn both bots on. This also sets their webhooks.
   For Telegram Serverless follow [serverless/telegram/README.md](serverless/telegram/README.md) instead.
3. Create a private group, turn on **Topics**, add the team bot as an administrator with the right
   to manage topics. Send `/id` there and paste the answer as the group ID.
4. Each manager opens Налаштування → Інтеграції and presses **Прив'язати мій Telegram**.
   Without this their replies in the group are not sent to clients.
5. In the CMS set the Telegram contact to the client bot's link.

"Sign in with Telegram" on the website also needs `NEXT_PUBLIC_TELEGRAM_BOT_ID` in the client app, a
new build, and the site's domain set in @BotFather.

### Instagram

1. The account must be professional (business or creator). In the Instagram app allow access to
   messages for connected tools (Settings → Messages and story replies → Message controls).
2. Create an app at developers.facebook.com with **Instagram API with Instagram Login**, add the
   account and generate a token with `instagram_business_basic` and
   `instagram_business_manage_messages`.
3. Paste the token and the Instagram app secret in the admin. The card then shows a Callback URL and
   a Verify token: enter both in the Meta app's webhook form and subscribe to `messages` and
   `messaging_postbacks`.
4. Turn the switch on. The check cannot prove the app secret: send a test message to do that.
5. Publish the app. Until Meta grants access to these permissions, only people with a role in the
   app can be tested.

Instagram accepts replies for 24 hours after the client's last message. The token is renewed every week.

---

## Vercel project reference

| App | Project | Project ID | Domain |
|---|---|---|---|
| Admin | `udo-craft-admin` | `prj_UKfsyyoJDIIhJ67xXqSnBy2c7zmk` | `admin.u-do-craft.store` |
| Client | `udo-craft-client` | `prj_GTScm9WnDiwD837rrOKHsXiFRsFS` | `u-do-craft.store` |
| Org | `udo-craft` | `team_XX3rqg5IE2XdK6oxIVibJTt6` | — |

---

## Troubleshooting

**Build fails: "Cannot find module '@udo/shared'"**
The build must run from the repo root. The `vercel.json` `buildCommand` handles this with `cd ../..`. Don't run `vercel deploy` from inside an app directory.

**Build fails: "No Next.js version detected"**
The Vercel project's Root Directory setting is wrong. It must be `apps/admin` or `apps/client` (not empty, not the repo root).

**Build fails: "Missing required Supabase environment variable"**
Add the env vars in Vercel dashboard → Project Settings → Environment Variables.

**Domain shows old code after deployment**
Go to Vercel dashboard → project → Deployments → find the latest Ready deployment → promote to production.

**Type errors in CI**
Run `npm run type-check` locally and fix before pushing.
