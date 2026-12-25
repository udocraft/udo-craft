---
name: ui-check
description: Static check of changed .tsx against the U:DO UI contract - raw HTML controls instead of @udo/ui, targets under 44 px, icon buttons without aria-label, images without alt, clicks on non-interactive elements, arbitrary text sizes or colours, more than one h1 and skipped heading levels. Use after any UI change, before /ship-check, or to audit a screen's files.
---

# UI check

```bash
node .claude/skills/ui-check/ui-check.mjs                 # lines added on this branch vs origin/main
node .claude/skills/ui-check/ui-check.mjs <file|dir>…     # whole files, for auditing an existing screen
```

- **FAIL** blocks: fix it. `/ship-check` runs this and fails on it.
- **WARN** needs a one-line reason if you keep it (for example, a dense admin table that uses `size="sm"`).
- Default mode checks only lines you added, so old code in a touched file does not drown the result.
- Rule numbers point at the UI contract in `.claude/agents/ui-builder.md`.

It is a regex-level check, not an AST: it cannot see computed sizes, contrast, focus order or whether a screen has one task. Those need `ui-auditor` in a browser.

Return to the caller: the summary line, every FAIL, and the WARN count.
