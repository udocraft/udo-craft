# U:DO agent teams and routing

Project agents live in `.claude/agents/`, project skills in `.claude/skills/`, project rules in the root `CLAUDE.md`. Model per task: **Opus** (effort high) for complex planning and decisions, **Sonnet** (effort medium) by default, **Haiku** (effort low) for simple work that needs no judgement. The main session defaults to Sonnet; switch to Opus in the model picker for architecture or risky changes.

## Teams

| Area | Lead (model) | Executors (model) | Skills |
|---|---|---|---|
| Orchestration | `orchestrator` (Opus) | all | `/handoff` |
| Release | main session (Sonnet) | `cicd-expert` (Sonnet, advice) | `/deploy` |
| Front end (client, admin, packages) | `eng-builder` (Sonnet) | `eng-fixer` (Haiku), `eng-scout` (Haiku, read-only) | `/ship-check`, `/simplify` |
| Back end (Supabase, RLS, API routes, integrations) | `backend-builder` (Sonnet) | `eng-fixer` (Haiku) | `/ship-check`, `/security-review` |
| Review | `eng-reviewer` (Sonnet, read-only) | | `/code-review`, `/security-review` |
| Design direction and system | `design-lead` (Sonnet) | `design-tuner` (Haiku) | Figma plugin |
| UI screens and accessibility | `ui-builder` (Sonnet) | `ui-auditor` (Sonnet, read-only, browser), `design-tuner` (Haiku) | `/ui-check` |
| UX / CX and admin-client parity | `cx-auditor` (Sonnet, read-only) | `eng-scout` (Haiku) | `/parity-check` |
| Performance and technical SEO | `web-quality-auditor` (Sonnet, read-only) | `eng-scout` (Haiku) | `/audit-perf`, `/audit-seo` |
| Marketing and content SEO | `marketing-lead` (Sonnet) | `marketing-copy` (Haiku) | web search |

## Expert consultants (Sonnet, advise only)

| Expert | Covers |
|---|---|
| `finance-expert` | unit economics, pricing, cash flow, close |
| `fashion-expert` | garments, print methods, sizing, palettes, collections |
| `sales-expert` | lead qualification, outreach, proposals, objections |
| `nlp-expert` | LLM features, prompts, evals, locale quality (`claude-api` skill) |
| `cicd-expert` | GitHub Actions, Vercel, Supabase migrations, hooks, rollback |

No `engineering:*`, `design:*`, `marketing:*`, `finance:*` or `small-business:*` plugins are installed (checked 2026-12-25). Agents use the built-in skills and the project skills above.

## Routing

- **Opus**: decomposition, trade-offs, security judgement, conflict resolution, final synthesis.
- **Sonnet**: feature code, backend, design direction, audits, reviews, campaign strategy.
- **Haiku**: search and counting, mechanical fixes, token tunings from a brief, short copy variants.
- Escalate Haiku → Sonnet when judgement is needed; Sonnet → Opus when agents disagree or the change touches auth, payments, CMS HTML or data.

## Workflow

1. Orchestrator reads `CLAUDE.md` and `docs/state/<branch>.md`, verifies the claims, and writes a wave plan with file ownership.
2. Read-only wave in parallel: scout, auditors, reviewer, lead briefs.
3. Edit wave only on disjoint file sets. Builders and fixers before tuners.
4. Gate: `/ship-check` (includes `/ui-check`), plus `/parity-check` for customiser work, `ui-auditor` for new or redesigned screens, `eng-reviewer` for risky diffs.
5. Orchestrator synthesises and runs `/handoff`. The user approves commit and push.
6. Release: `/deploy` on the PR. It merges to `main` after one yes from the user, and applies production migrations only after a yes per file.

## Token rules

- Agents write long output to `docs/state/reports/<YYYY-MM-DD>-<topic>.md` and return at most 10 lines with the path.
- Scripts first (`parity.mjs`, `ship-check.mjs`, grep counts), reading second, whole files last.
- One agent per question. No agent for work that a few direct tool calls answer.

## Automation (`.claude/settings.json`)

| Hook | What it does |
|---|---|
| PreToolUse `guard-paths.mjs` | Blocks reading or editing real `.env*` files (`.env.example` allowed) |
| PostToolUse `post-edit.mjs` | Records edited workspaces; adds a parity reminder when a customiser file changes |
| Stop `stop-typecheck.mjs` | Type-checks only the workspaces edited this turn; on errors, sends them back once |

Denied commands: `supabase db push/reset`, `vercel --prod`, `git push --force`. Deploying does not need them: merging to `main` deploys (see `/deploy`).

## Rules

- Subagents never commit, push, merge or deploy. Only the main session does, through `/deploy` and with the user's yes.
- Agents never touch the user's uncommitted files without listing them first.
- Marketing agents draft; nothing is published or sent.
- Analytics, Amplitude, Clarity and Ahrefs need authorisation via `/mcp` before agents can use them.
