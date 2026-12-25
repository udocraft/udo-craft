---
name: handoff
description: Save the state of the current work to docs/state/<branch>.md so the next session or agent continues without re-discovery. Use at the end of a substantive session, before a context switch, when the user says "save progress", "hand off", "continue later", or before spawning a session that continues this work.
---

# Hand-off note

One file per branch: `docs/state/<branch with / replaced by ->.md`. Overwrite it; it holds the current state, not a history (git has the history).

```bash
b=$(git branch --show-current | tr '/' '-'); echo "docs/state/$b.md"
git status --short; git log --oneline main..HEAD | head -15
```

## Template (keep it under 40 lines)

```markdown
# <branch>: <one-line goal>
Updated: <YYYY-MM-DD>

## Done
- <change> (<file>), verified by <command and result>

## In progress
- <what>, next step: <exact next action>, files: <paths>

## Decisions
- <decision> because <reason> (user confirmed / my default)

## Open questions for the user
- <question> (suggested default: <x>)

## Not verified
- <what was not run or checked, and why>

## Pointers
- Reports: docs/state/reports/<file>.md
- Key files: <path:line>
```

## Rules

- Facts with evidence, not a transcript. No secrets, tokens, customer data or env values.
- List uncommitted files that belong to the task, and say which do not.
- At the start of a session on a branch, read this file first (CLAUDE.md says so).
- Do not commit the note unless the user asks; it travels with the branch when they commit.
