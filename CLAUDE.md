# U:DO: project guide for Claude

U:DO is a B2B corporate-merch and print-on-demand platform: a storefront with a live product customiser, cart, checkout, customer cabinet and 11 locales, plus an admin ERP/CRM. It is not an agency site; do not reposition it.

## Repo map (verified 2026-12-25)

| Path | What | Notes |
|---|---|---|
| `apps/client` | Storefront, Next 14.2 App Router, Tailwind 4, next-intl (11 locales) | Port 3100 in `.claude/launch.json` |
| `apps/admin` | Admin ERP/CRM, Next 14.2, Tailwind 4, Ukrainian UI, no next-intl | Standards: `apps/admin/GEMINI.md` |
| `apps/telegram-mini-app` | Telegram mini app | Has its own `CLAUDE.md` |
| `packages/shared` | Types, zod schemas, `useCustomizer` hook, `orders.ts` | Used by both apps |
| `packages/ui` | Shared shadcn primitives and a few components | Both apps import it |
| `packages/authz`, `config`, `styles`, `storybook` | RBAC, config, tokens, stories | |
| `supabase/migrations` | SQL migrations | Live DB was changed by hand: migrations are not proof of the live schema |
| `.github/agent`, `docs/AGENT_PIPELINE.md` | Ticket pipeline on GitHub Actions | Protected path |
| `Plan.md` | Storefront audit and roadmap | Verify a claim before relying on it |
| `docs/state/` | Hand-off notes per branch, written by `/handoff` | Read the one for your branch first |

**Customiser lives in two places** (`docs/ARCHITECTURE.md` gives an old path):
- Client: `apps/client/src/app/[locale]/order/_components/` (38 files, the source of truth)
- Admin: `apps/admin/src/app/(dashboard)/orders/new/_components/` (20 files, a forked copy)
- Shared logic: `packages/shared/src/useCustomizer.ts`

## Commands

```bash
npm run type-check --workspace=client   # or admin
npm run lint --workspace=client
npm run test --workspace=client         # vitest
npm run test:e2e --workspace=client     # playwright, needs dev server
npm run build:shared && npm run build:ui
```

Run the checks for the workspaces you touched, not the whole monorepo. `/ship-check` does this.

## Rules

1. **Customiser parity.** A change to the client customiser must say what it means for admin: same change in admin, admin-only slot, or "not applicable" with a reason. Until the UI moves to `packages/customizer`, the parity hook warns on every edit. Run `/parity-check` before merging customiser work.
2. **Client is the source of truth for UX.** Admin flows that create orders for a customer must look and behave like the client flow, except for admin-only parts (price override, customer picker, notes).
3. **Deploy and data safety.** Deploy only with `/deploy`: it merges the PR to `main` (Vercel deploys) after the user's yes. Never `supabase db push`/`reset`, never `vercel --prod`. New migration files go to staging (`udocraft-stg`) by Claude and to production (`udocraft`) only after the user's yes for that file, through `/deploy`. No other SQL on production.
4. **Secrets.** Never read, print or commit `.env*`. Name variables, never values.
5. **Git.** Commit, push or open a PR only when the user asks. Check `git status` first and never stage files that are not part of the task.
6. **Scope.** Smallest complete change. No drive-by refactors. Files under about 400 lines.
7. **i18n.** Client UI text goes through next-intl (`apps/client/messages/*.json`, all 11 locales). Admin text is Ukrainian, inline.
8. **Standards.** UI rules: `docs/UI_UX_STANDARDS.md`, admin anatomy: `apps/admin/GEMINI.md`. Touch targets 44 px, WCAG 2.1 AA.

## Working with agents (`.claude/TEAMS.md` has the full routing)

- Opus (effort high) for complex planning and decisions, Sonnet (effort medium) by default, Haiku (effort low) for simple work that needs no judgement.
- Read-only work runs in parallel. Edits run in parallel only on disjoint file sets.
- Agents write long reports to `docs/state/reports/<date>-<topic>.md` and return a summary of 10 lines or fewer with the path. The orchestrator reads the file only when needed.
- Built-in skills to use instead of plugins: `/code-review`, `/security-review`, `/simplify`.
- Project skills: `/parity-check`, `/ui-check`, `/audit-perf`, `/audit-seo`, `/ship-check`, `/deploy`, `/handoff`.
- UI work: `ui-builder` builds one screen at a time against the UI contract, `ui-auditor` verifies it in the browser.

## Context hygiene

- Start a task by reading `docs/state/<branch>.md` if it exists, then only the files the task needs.
- End a substantive session with `/handoff` so the next one starts without re-discovery.
- Search with Grep/Glob before reading. Do not read `design-sync.json` (150 KB), `schema.sql` (46 KB) or `package-lock.json` whole; grep them.
