---
name: parity-check
description: Compare the admin and client customisers (files, drift, features only one side has) and report what admin needs to match the client. Use before merging any customiser change, when the user says admin and client look or behave differently, or to plan moving the customiser into a shared package.
---

# Customiser parity check

The client customiser is the source of truth. Admin has a forked copy. This skill measures the gap cheaply, then judges it.

## 1. Measure (script, no file reads)

```bash
node .claude/skills/parity-check/parity.mjs > docs/state/reports/$(date +%F)-parity.md
```

The report has: files in both apps with diff line counts, files that do the same job under different names, client-only files and admin-only files, and commit counts for 90 days.

## 2. Judge (read only what the table points at)

For each row with a diff over 20 lines, and each client-only file, decide one of:
- **Port**: admin must have it (e.g. layer settings, size/colour table).
- **Admin slot**: admin-only on purpose (price override, customer picker, manager notes).
- **Not applicable**: client-only on purpose (tour, paywall, auth modal, share links); give the reason.

Read the two files side by side only for rows where the name does not settle it. Use `diff` output before reading whole files.

## 3. Report

Append to the same report file a table: file or feature, decision, impact (blocks order / slows / cosmetic), effort (S/M/L). Return to the caller at most 10 lines: counts per decision, the top 3 gaps and the report path.

## When the scope is a single change

If the caller only changed one or two customiser files, skip the full table: run `diff` on those files between the apps and say for each one: port, admin slot or not applicable.
