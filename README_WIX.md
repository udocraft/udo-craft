# Wix Store Integration – Quick Start

## What You Now Have

A **fullscreen iframe embed** of your product customiser that works on the Wix store at `udo-ua.com`.

- **Code reuse:** 100% — same customiser code as `/order` page
- **Security:** CORS + CSP restricted to Wix domain only
- **Communication:** PostMessage API sends designs back to Wix
- **Status:** Ready to integrate; no rewrites needed

## The Simple Version

1. **User clicks "Customize"** on a Wix product page
2. **Iframe opens** (fullscreen customiser)
3. **User designs** (canvas, layers, fabric.js, AI generation, all included)
4. **Clicks "Add to Cart"** → PostMessage sends design to Wix page
5. **Wix page receives message**, adds to Wix cart, proceeds to checkout

## For the Tech Lead

### Files Changed
- `next.config.mjs` — CSP & CORS headers (11 routes configured)
- `src/app/[locale]/order/_main.tsx` — Added `isEmbed` mode (~50 lines)
- `src/app/[locale]/embed/customize/[productId]/page.tsx` — New entry point
- `src/app/[locale]/embed/customize/[productId]/_components/EmbedCustomizer.tsx` — New wrapper

### No Breaking Changes
- `/order` page works exactly as before
- All child components unchanged
- Zero new dependencies

### Type-Safe
- `npx tsc --noEmit` ✓

## For the Wix Team

### Setup (3 Steps)

1. **Create CMS Collection** in Wix:
   - Name: `Customizer-Products`
   - Fields: `wixProductId`, `customiserId`, `customiserName`
   - Add rows mapping each Wix product to customiser product

2. **Add Button** to product page:
   - Add "Customize" button in Classic Editor

3. **Add Velo Code** (see WIX_INTEGRATION.md for full code):
   ```javascript
   // Listen for messages from embed
   window.addEventListener('message', (event) => {
     if (event.origin !== 'https://udocraft.app') return;
     if (event.data.source !== 'udo-craft/customizer') return;
     
     if (event.data.type === 'add-to-cart') {
       handleAddToCart(event.data.design);
     }
   });
   
   // Open customizer
   function openCustomizer() {
     // Look up product, build iframe URL, show in modal
   }
   ```

## URL Format

```
https://udocraft.app/[locale]/embed/customize/[productId]?origin=[PARENT_ORIGIN]
```

Example:
```
https://udocraft.app/uk/embed/customize/f5e0f0d4-205d-4f66-98e3-bfcb41ae95da?origin=https://udo-ua.com
```

## PostMessage Contract

**Customiser → Wix (what you receive):**

```json
{
  "source": "udo-craft/customizer",
  "type": "ready",
  "product": {
    "id": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
    "slug": "футболка-базова",
    "name": "Футболка Base"
  }
}
```

```json
{
  "source": "udo-craft/customizer",
  "type": "add-to-cart",
  "design": {
    "v": 1,
    "productId": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
    "productSlug": "футголка-базова",
    "productName": "Футголка Base",
    "size": "M",
    "color": "Red",
    "quantity": 2,
    "itemNote": "Custom note",
    "unitCents": 99000,
    "printCents": 15000,
    "totalCents": 228000,
    "printSides": [
      {
        "side": "front",
        "kind": "print",
        "sizeLabel": "DTF Small",
        "priceCents": 15000,
        "url": "s3://bucket/design.png"
      }
    ],
    "mockupUrl": "s3://bucket/mockup.jpg",
    "createdAt": "2025-01-10T14:22:33.456Z"
  }
}
```

## Pricing Integration

### Two Options

**A. Wix Variants (Recommended)**
- Create Wix variants for each print size/type
- Example: DTF Small (+150 UAH), DTF Medium (+250 UAH)
- Map `design.printSides[0].sizeLabel` to variant
- Wix cart shows correct total automatically

**B. Linked Checkout**
- Send user to your checkout instead of Wix cart
- Full control over pricing and UI
- Trade-off: Two payment systems

See WIX_ARCHITECTURE.md for detailed flow diagrams.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Iframe blank | Check Network tab for 404s on `/api/products`. Verify CORS headers. |
| PostMessage not received | Check `event.origin === 'https://udocraft.app'` in Velo code. |
| Design sent but price wrong | Verify `printCents` calculation. If using variants, confirm Wix prices match. |
| Upload fails | Check rate limit: 10 uploads per IP per 60 seconds. |

## Documentation

Start with **one** of these:
- **[WIX_INTEGRATION.md](./WIX_INTEGRATION.md)** ← Full setup guide with all code
- **[WIX_ARCHITECTURE.md](./WIX_ARCHITECTURE.md)** ← System diagrams & security model
- **[EMBED_IMPLEMENTATION.md](./EMBED_IMPLEMENTATION.md)** ← Technical details
- **[WIX_EMBED_CHECKLIST.md](./WIX_EMBED_CHECKLIST.md)** ← Go-live checklist

## Go-Live Checklist

- [ ] Velo event listener code added to product page
- [ ] CMS collection created and populated
- [ ] Customize button added to page
- [ ] Test on staging Wix site (customize, add to cart)
- [ ] Verify CORS headers in Network tab
- [ ] Pricing matches (if using variants)
- [ ] Deploy to production Wix store

## Questions?

Refer to the docs:
1. What is this? → README_WIX.md (you're reading it)
2. How do I set it up? → WIX_INTEGRATION.md
3. How does it work? → WIX_ARCHITECTURE.md
4. What changed in the code? → CODE_CHANGES_SUMMARY.md
5. Ready to go live? → WIX_EMBED_CHECKLIST.md

---

**Status:** ✓ Implementation complete, ready to integrate with Wix.

**Next step:** Coordinate with Wix team to set up CMS collection and Velo code.
