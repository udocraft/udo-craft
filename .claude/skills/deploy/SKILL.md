---
name: deploy
description: Ship a U:DO pull request to production - local gate, CI, Vercel preview check, migrations (staging by Claude, production after the user's yes per file), merge to main, wait for the Vercel production deployment and smoke-check both domains. Use when the user says deploy, ship to prod, release or merge and deploy.
---

# Deploy

How U:DO deploys (verified 2026-12-25): Vercel's GitHub integration builds a **Preview** for every pushed branch (`Preview – udo-craft-client` / `-admin`) and **Production** for every commit on `main`. There is no CLI deploy: never run `vercel`, `vercel --prod` or `supabase db push` (both are denied in `.claude/settings.json`). `develop` is abandoned (hundreds of commits behind `main`); PRs go straight to `main`.

Input: a PR number, or the current branch's open PR. Stop at the first failed step and report it.

## 1. Gate

```bash
node .claude/skills/ship-check/ship-check.mjs
gh pr checks <PR> --watch --fail-fast
gh pr view <PR> --json mergeable,mergeStateStatus,reviewDecision,headRefOid
```

Not mergeable or a required review missing: stop and say what is needed. A branch behind `main` that merges cleanly is fine.

## 2. Preview (the staging check)

```bash
node .claude/skills/deploy/wait-deploy.mjs <headRefOid> Preview 15
```

Smoke-check each preview URL it prints: `curl -s -o /dev/null -w '%{http_code}' <url>`. 200, 307 or 308 passes. 401 means Vercel deployment protection: say so and treat it as passed only if the deployment state is `success`.

## 3. Migrations (only if the PR adds files under `supabase/migrations/`)

```bash
gh pr diff <PR> --name-only | grep '^supabase/migrations/'
supabase projects list -o json   # staging = "udocraft-stg", production = "udocraft"; use each project's ref
```

The live database was changed by hand, so its migration history does not match the repo: apply **only the new files**, one at a time, oldest first. Never `db push`, never `db reset`.

1. **Staging.** The staging project must be `ACTIVE_HEALTHY`. If it is paused or missing, stop and tell the user. Apply and report the output:
   `supabase db query --project-ref <staging-ref> --file supabase/migrations/<file>.sql`
2. **Production, per file.** Ask: "Apply `<file>` to the production database?" with a one-line summary of what it changes and whether it can be undone. Apply only after a clear yes for that file:
   `supabase db query --project-ref <prod-ref> --file supabase/migrations/<file>.sql`
   Migrations go to production **before** the merge, so the new app code finds its schema.

Never print connection strings or keys. A failed statement stops the deploy; do not try to repair the schema by hand without the user.

## 4. Production

Ask once, in its own paragraph: "Merge PR #<n> into main and deploy it to production?" Then:

```bash
gh pr merge <PR> --merge
MERGE_SHA=$(gh pr view <PR> --json mergeCommit --jq .mergeCommit.oid)
node .claude/skills/deploy/wait-deploy.mjs "$MERGE_SHA" Production 20
curl -s -o /dev/null -w 'client %{http_code}\n' https://u-do-craft.store
curl -s -o /dev/null -w 'admin  %{http_code}\n' https://admin.u-do-craft.store
```

Never `--admin` to bypass branch protection, never `--squash`/`--rebase` (the repo uses merge commits), never force-push.

## 5. Report

A table: step, result, evidence (check counts, deployment URLs, HTTP codes, migration output). Then one line: live, or what failed.

**If production is broken:** say so first. Rollback options, for the user to choose: promote the previous Ready deployment in the Vercel dashboard (fastest, user does it), or open a revert PR (`git revert -m 1 <merge-sha>`) and run `/deploy` on it. Schema changes are not rolled back by either.
