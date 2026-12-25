---
name: ship-check
description: Local pre-PR gate for U:DO. Runs type-check, lint and unit tests only for the workspaces changed against main, then checks customiser parity and the diff for leftovers. Use before saying work is done, before a commit or PR, or when the user asks "is it ready".
---

# Ship check

## 1. Checks for changed workspaces only

```bash
node .claude/skills/ship-check/ship-check.mjs   # base defaults to origin/main
```

Exit 0 means all pass. A change in `packages/*` also checks both apps. If a check fails, say whether the error is in a file this branch changed (`git diff --name-only origin/main...HEAD`) or predates it. Fix the ones you caused.

## 2. Diff review (read the diff, not the files)

```bash
git diff origin/main...HEAD --stat
git diff origin/main...HEAD -- '*.ts' '*.tsx' | grep -nE '^\+.*(console\.log|debugger|TODO|FIXME|as any|@ts-ignore|dangerouslySetInnerHTML)'
```

- Report each hit with file and line. `as any` and `dangerouslySetInnerHTML` need a reason.
- New client UI text must exist in every `apps/client/messages/*.json` (11 locales). Check with `grep -c '"<key>"' apps/client/messages/*.json`.
- A diff touching either customiser runs `/parity-check` in single-change mode.
- A new migration needs a rollback comment and must not be applied by you.

## 3. E2E (only when asked or when the customiser, cart or checkout changed)

```bash
npm run test:e2e --workspace=client -- customizer.e2e.ts
```

It needs the dev server; say so if it was not run.

## Report

A table: check, result, evidence. Then one line: ready, or what blocks it. Never commit or push as part of this skill.
