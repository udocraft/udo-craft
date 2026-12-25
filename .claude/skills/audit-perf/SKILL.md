---
name: audit-perf
description: Performance audit for the U:DO storefront or admin - Core Web Vitals risks, bundle size per route, client vs server components, lazy loading of heavy libraries, images and fonts. Use when the user asks about speed, Lighthouse, Web Vitals, bundle size, or before a release that changes the home, product or customiser pages.
---

# Performance audit

Default target: `apps/client`. Say which app you audit. Cheap static passes first; build only when numbers are needed.

## 1. Static pass (seconds)

```bash
cd apps/client/src
grep -rl '"use client"' --include=*.tsx . | wc -l                     # client component count
grep -rln "from ['\"]fabric['\"]\|from ['\"]@tiptap" --include=*.tsx . # heavy libs: must sit behind next/dynamic
grep -rn "dynamic(" --include=*.tsx . | wc -l
grep -rn "<img " --include=*.tsx . | grep -v "eslint-disable"           # should be next/image
grep -rn "next/font" --include=*.tsx --include=*.ts . | head            # fonts self-hosted?
grep -rn "<Script\|<script" --include=*.tsx . | head                    # third-party scripts and their strategy
```

For each `"use client"` file under `app/` routes that has no state, effects or handlers, flag it as a server-component candidate.

## 2. Build numbers (minutes, only when asked)

```bash
npm run build:shared && npm run build:ui && npm run build --workspace=client 2>&1 | tail -60
```

Read the route table: First Load JS per route. Flag routes over 200 kB and say which import drives it.

## 3. Lab test (only with a running server)

Start the client with the `client` launch config (port 3100). Use the browser tools on `/`, one product page and `/order`: check LCP element, layout shift on load and long tasks in the console. If Lighthouse is available, run it with `npx lighthouse http://localhost:3100 --only-categories=performance --output=json --quiet` and keep only the metrics.

## Report

Write `docs/state/reports/<YYYY-MM-DD>-perf.md`: a table of finding, MEASURED or INFERRED, impact (LCP/INP/CLS/bundle), file:line, fix, effort. Return at most 10 lines with the path. Cross-check against `Plan.md` performance items and say which are already done.
