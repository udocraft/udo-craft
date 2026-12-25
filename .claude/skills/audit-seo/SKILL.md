---
name: audit-seo
description: Technical SEO audit for the U:DO storefront - metadata per route and locale, canonical and hreflang for 11 locales, sitemap.ts, robots.ts, Open Graph, JSON-LD structured data, indexability of cabinet and admin. Use when the user asks about SEO, search visibility, meta tags, sitemap or structured data.
---

# Technical SEO audit

Target: `apps/client/src/app`. Content and keyword strategy belong to marketing-lead; this skill covers what crawlers see.

## 1. Inventory (seconds)

```bash
cd apps/client/src/app
find . -name page.tsx | sort                                         # every route
grep -rl "generateMetadata\|export const metadata" --include=*.tsx . # routes with metadata
cat robots.ts sitemap.ts
grep -rn "alternates\|languages:\|canonical" --include=*.ts --include=*.tsx . | head -30
grep -rn "application/ld+json" --include=*.tsx . | head
grep -n "locales" ../i18n/*.ts | head
```

Build a table: route, has metadata, title/description localised (uses `getTranslations`), canonical, hreflang for all locales plus `x-default`, in sitemap, should be indexed.

## 2. Rules to check

- Every public route has a localised title and description; no duplicate titles across routes.
- `alternates.languages` lists all 11 locales and `x-default`, matching `localePrefix: "as-needed"` (default locale has no prefix).
- `sitemap.ts` lists every public route per locale, and no `cabinet`, `auth`, `pay`, `checkout` or API routes. `robots.ts` disallows those.
- `cabinet`, `auth`, `checkout`, `pay` pages set `robots: { index: false }`.
- JSON-LD: Organization on the home page, Product with offers on product pages, BreadcrumbList; `<` escaped in the JSON (`.replace(/</g, "\\u003c")`).
- Open Graph image exists per locale (`opengraph-image.tsx`).

## 3. Live check (only with a running server)

```bash
curl -s http://localhost:3100/ | grep -oE '<(title|link rel="(canonical|alternate)"|meta name="(description|robots)")[^>]*>' | head -30
curl -s http://localhost:3100/sitemap.xml | head -40
```

## Report

Write `docs/state/reports/<YYYY-MM-DD>-seo.md` with the route table and findings (file:line, impact, fix). Return at most 10 lines with the path.
