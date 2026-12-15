# Embed Implementation Summary

## What Was Built

A fullscreen iframe embed of the existing product customiser for use on the Wix store.

**Code reuse: 100%** — no customiser logic was rewritten. The embed route loads the same `OrderPageInner` component used by the standalone `/order` page.

## Changes Made

### 1. Security Headers (`next.config.mjs`)

- Updated CSP `frame-ancestors` to allow `https://udo-ua.com`
- Added `X-Frame-Options: ALLOWALL` for `/embed/*` routes (removed SAMEORIGIN restriction)
- Added CORS headers (`Access-Control-Allow-Origin: https://udo-ua.com`) for:
  - `/api/upload` (file attachment uploads)
  - `/api/products`, `/api/print-zones`, `/api/size-charts`, `/api/materials`, `/api/product-color-variants` (catalog data)
  - `/api/categories` (optional)
  - `/api/print-type-pricing` (pricing data)

### 2. Embed Mode in Customiser (`src/app/[locale]/order/_main.tsx`)

- Added `isEmbed` and `embedParentOrigin` props to `OrderPageInnerProps`
- When `isEmbed=true`:
  - Hides step header, cart panels, and checkout UI
  - Shows only the customiser canvas
  - On "add to cart" click, posts `EmbedDesign` message to parent window instead of adding to local cart
- Uses PostMessage to communicate with Wix page

### 3. Embed Entry Point (`src/app/[locale]/embed/customize/[productId]/`)

- **page.tsx**: Loads catalog data and renders the customiser
- **_components/EmbedCustomizer.tsx**: 
  - Sends `ready` PostMessage when mounted
  - Filters product list to only the requested product (single-product mode)
  - Passes `isEmbed=true` to OrderPageInner

## How It Works

1. **Wix product page loads**:
   - User clicks "Customize" button
   - Velo code looks up customiser product ID from CMS table
   - Opens iframe: `https://udocraft.app/uk/embed/customize/[productId]?origin=https://udo-ua.com`

2. **Embed initializes**:
   - Loads catalog (products, materials, print zones, pricing)
   - Sends `ready` PostMessage to parent (Wix page)
   - Displays single product in customiser

3. **User designs**:
   - Customiser works identically to standalone version
   - No checkout or cart UI visible

4. **User clicks "Add to Cart"**:
   - Design data is sent to parent via PostMessage: `{ source, type: "add-to-cart", design }`
   - Wix page receives message, adds to Wix cart
   - Embed stays open (or can close via parent signal)

## PostMessage Contract

**Customiser → Parent:**
```typescript
{
  source: "udo-craft/customizer",
  type: "ready",
  product: { id: string, slug: string, name: string }
}
```

```typescript
{
  source: "udo-craft/customizer",
  type: "add-to-cart",
  design: {
    v: 1,
    productId, productSlug, productName,
    size, color, quantity, itemNote,
    unitCents, printCents, totalCents,
    printSides: [ { side, kind, url, priceCents, ... } ],
    mockupUrl,
    createdAt: ISO string
  }
}
```

**Parent (Wix) must always validate `event.origin === 'https://udocraft.app'`** before processing.

## Testing

**To test locally:**

1. Start the dev server: `npm run dev`
2. Visit: `http://localhost:3000/uk/embed/customize/[productId]?origin=http://localhost:3000`
   - Replace `[productId]` with an active product ID from the database
3. Browser console should show: `Customiser ready for product: [name]`
4. Design something and click "Finish & Add to Cart" → console shows PostMessage sent

**To test on Wix:**

1. Deploy this code to production (udocraft.app)
2. Add iframe to Wix product page via Embed HTML widget
3. Set up Velo event listener (see WIX_INTEGRATION.md)
4. Click customize, design, add to cart → Wix cart should update

## Price Accuracy

**Current:** The embed calculates price correctly (`unitCents + printCents`), but Wix cart will only charge the base product price unless print cost is added as a variant price.

**Solution (Path A):**
- Create Wix variants for each print size/type with their price modifier
- Map `design.printSides[0].sizeLabel` to Wix variant selection
- Wix cart then shows correct total

**Data source:** Print pricing comes from Supabase `print_type_pricing` table. Can generate a CSV export to populate Wix variants.

## Files Changed

| File | Change |
| --- | --- |
| `next.config.mjs` | CSP & CORS headers |
| `src/app/[locale]/order/_main.tsx` | Added `isEmbed` mode, PostMessage integration |
| `src/app/[locale]/embed/customize/[productId]/page.tsx` | New: Embed entry point |
| `src/app/[locale]/embed/customize/[productId]/_components/EmbedCustomizer.tsx` | New: Wrapper component |
| `src/app/[locale]/embed/_lib/loadCatalog.ts` | Fixed TypeScript type issues |

## Next Steps

1. **CMS Mapping**: Create Wix CMS collection to map Wix product IDs → customiser product IDs
2. **Wix Setup**: Add Embed HTML widget to product page, set up Velo event listener
3. **Variant Pricing** (optional): If using Path A, export print pricing and create Wix variants
4. **QA**: Test on staging Wix site, then deploy to production

See **WIX_INTEGRATION.md** for detailed setup instructions.
