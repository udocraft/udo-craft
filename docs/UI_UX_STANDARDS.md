# UI/UX Standards & Consistency Guide

This document defines the mandatory UI/UX standards for both **Client** and **Admin** applications of U:DO. All new features and refactors MUST adhere to these standards to ensure end-to-end consistency and a high-quality SaaS experience.

## 🏛 Core Mandates

### 1. Strict Shadcn UI Adoption
*   **Source of Truth:** All UI components MUST be based on Shadcn UI.
*   **No Manual CSS:** Avoid custom CSS or heavy Tailwind nesting for basic components. Use Shadcn primitives (Button, Input, Sheet, Dialog, etc.).
*   **Consistency:** If a component exists in `packages/ui`, use it. If not, create it there first if it's shared.

### Server components and links
*   `Button asChild` loses its classes when the child is a client `Link` passed from a **server** component. In server code style links with `buttonVariants` (`@udo/ui/components/ui/button-variants`, no `"use client"`): `<Link className={buttonVariants({ variant: "primary", size: "lg" })}>`. In client components `asChild` is fine.
*   Hex colours only in `src/lib/canvas-colors.ts` (garment, ink and canvas data). UI chrome uses tokens; dark bands use the `.inverse` scope.

### 2. Sizing & Touch Targets (Apple HIG Standard)
*   **Minimum Target:** Every primary interactive element MUST have a minimum touch area of **44px** in width or height.
*   **Implementation:** 
    *   Default height for Buttons/Inputs/Selects: `h-11` (44px) or `min-h-[44px]`.
    *   Large variant: `h-12` (48px).
    *   Icon buttons: Minimum `size-11` (44px).
*   **Client vs Admin:** Both applications must now follow this 44px standard for primary actions.

### 3. Visual Style: "SaaS Best Practice"
*   **Rounding:** All primary interactive elements (Buttons, Inputs, Selects, Badges) MUST be fully rounded (`rounded-full`).
*   **Borders:** Use consistent `border-border` and `bg-background` for containers.
*   **Shadows:** Use standard Tailwind shadows (`shadow-sm`, `shadow-md`, `shadow-lg`) to denote hierarchy.

### 4. Responsive Layout Standards
*   **Outer Padding:** Use `px-4 md:px-6` for headers, toolbars, and main content wrappers.
*   **Content Padding:** Standardize on `p-6` (24px) for cards and inner sections.
*   **Containers:** Use the `Container` primitive from `@udo/ui` (`default` = `max-w-6xl`, `prose` = `max-w-3xl`) with the `--spacing-gutter` gutter, and `Section` / `SectionHeader` for page bands. Tokens live in `apps/client/src/app/globals.css` (`@theme`).
*   **Type & colour:** No `text-[...]` or `bg-[#...]` classes (ESLint blocks them). Use the type scale (`text-xs` is the 12px floor, `text-eyebrow`, `text-h1`…`text-h4`, `text-lede`) and colour tokens; wrap dark sections in `.inverse` (or `Section tone="inverse"`).

### 5. One task per screen
*   Each screen has one job, stated in one sentence. One primary action (the filled button), at most one secondary; the rest are ghost/link buttons or live in a menu.
*   A flow with several jobs becomes steps (as the order flow does), not one long screen.

### 6. Type hierarchy
*   One `h1` per page. Headings go down in order (`h2` under `h1`), with no skipped levels; pick the heading level by structure and the size by the type scale.
*   Size steps: `text-h1` > `text-h2` > `text-h3` > `text-h4` > `text-lede` > `text-sm` > `text-xs` (12 px floor). Emphasis by weight or colour token, not by new sizes.

### 7. Accessibility (WCAG 2.1 AA)
*   Every control has a visible label or `aria-label`; icon-only buttons always have `aria-label`. Images have `alt` (empty for decorative).
*   Visible focus, full keyboard use in a logical order, errors shown next to the field, text contrast 4.5:1.
*   No `onClick` on `div`/`span`: use `Button` or a link.

`/ui-check` checks the static parts of sections 1, 2, 4, 6 and 7 on changed code; `ui-auditor` checks the rest in a browser.

## 🛠 Role-Specific Layouts

### Admin Application
*   **Wrapper:** Use `DashboardPage`.
*   **Header:** `DashboardHeader` with title and optional tabs in `titleAccessory`.
*   **Actions:** Primary CTAs in the top-right `actions` area.
*   **Toolbar:** Use `AdminToolbar` for filters and search (height `h-14`).
*   **Tables:** Always wrap in `AdminTablePanel`.

### Client Application
*   **Header:** Standard `SiteHeader` with consistent heights.
*   **Interactions:** Use Shadcn `Sheet` for the cart, `Dialog` for auth, and `Button` for all actions.
*   **Empty States:** Use `EmptyState` component with consistent icons and "Primary Action" patterns.

## 📋 Implementation Checklist
- [ ] Uses Shadcn UI primitives?
- [ ] Primary buttons/inputs are `h-11` and `rounded-full`?
- [ ] Padding follows `px-4 md:px-6`?
- [ ] No "magic" numbers or hardcoded sizes outside of standards?
- [ ] Fully responsive and touch-friendly (44px targets)?
- [ ] One task and one primary action on the screen?
- [ ] One `h1`, headings in order, sizes from the type scale?
- [ ] Every control labelled, keyboard and focus work?
- [ ] `/ui-check` has no FAIL?

## 🔄 Shared UI Strategy
To avoid duplication, Shadcn components should be centralized in `packages/ui/components/ui`. Both `apps/admin` and `apps/client` should ideally import from there or maintain exact parity if local overrides are necessary.
