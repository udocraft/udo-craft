# Wix Store Integration Guide

This document describes how to embed the product customiser into a Wix Stores product page.

## Architecture

The customiser is exposed as a fullscreen iframe at `/embed/customize/[productId]?origin=YOUR_ORIGIN`.

- **100% code reuse**: The embed route uses the same React + fabric.js customiser from `/order`
- **Security**: CSP and CORS are configured to allow `udo-ua.com` only
- **Communication**: PostMessage API sends designs back to the Wix page

## Setup Checklist

### 1. Environment: Wix Classic Editor

- **Editor**: Classic Editor (Velo enabled)
- **Store**: Catalog V3
- **Domain**: udo-ua.com (must match CORS config)

### 2. Add Products to CMS (Slug Mapping)

Create or add to your Wix CMS collection to map Wix product IDs to customiser product IDs/slugs:

| Wix Product ID | Customiser Slug | Customiser ID |
| --- | --- | --- |
| `c9dcb114-625e-4ab1-a343-7d3d8923b5b2` | футболка-базова | `uuid-here` |

This table enables the product page code to find the right product to open.

### 3. Velo Page Code

In your Wix product page (`/product/[product-slug]`), add this code:

```javascript
import { local } from 'wix-storage';

$w.onReady(function () {
  const customizeBtn = $w('#customizeButton'); // Your button ID
  
  customizeBtn.onClick(() => {
    openCustomizer();
  });
  
  // Listen for messages from the embed
  window.addEventListener('message', (event) => {
    // Always validate origin
    if (event.origin !== 'https://udocraft.app') return;
    
    const { source, type, design } = event.data;
    if (source !== 'udo-craft/customizer') return;
    
    if (type === 'ready') {
      console.log('Customiser ready for product:', design?.product?.name);
    }
    
    if (type === 'add-to-cart') {
      handleAddToCart(event.data.design);
    }
    
    if (type === 'error') {
      console.error('Customiser error:', event.data.message);
    }
  });
});

function openCustomizer() {
  const wixProductId = $w('#productPage').product._id; // Current product ID from Wix
  
  // Look up the customiser product using your CMS mapping
  wixw.queryEach({
    suppressAuth: false,
    collection: 'Customizer-Products', // Your CMS collection name
    queryExpression: [['wixProductId', '=', wixProductId]]
  }).then((items) => {
    if (!items || items.length === 0) {
      console.warn('Product not found in customiser catalog');
      return;
    }
    
    const customiserProductId = items[0].customiserId;
    const embedUrl = `https://udocraft.app/embed/customize/${customiserProductId}?origin=${window.location.origin}`;
    
    // Show the iframe in a modal/overlay
    const html = `<iframe src="${embedUrl}" style="width:100%; height:100%; border:none;"></iframe>`;
    
    // Use your modal/overlay component
    openModal(html);
  });
}

function handleAddToCart(design) {
  // design shape:
  // {
  //   v: 1,
  //   productId, productSlug, productName,
  //   size, color, quantity,
  //   unitCents, printCents, totalCents,
  //   printSides: [ { side, kind, url, priceCents, ... } ],
  //   mockupUrl,
  //   createdAt
  // }
  
  console.log('Adding to cart:', {
    name: design.productName,
    size: design.size,
    color: design.color,
    qty: design.quantity,
    total: design.totalCents / 100,
    mockup: design.mockupUrl,
  });
  
  // Add to Wix cart
  // See WIX_CART_INTEGRATION.md for handling print sizes as Wix variants
}
```

### 4. CORS & CSP (Already Configured)

The backend already has the headers set up. No additional action needed.

**What's configured:**
- `X-Frame-Options: ALLOWALL` for `/embed/*` routes
- `Access-Control-Allow-Origin: https://udo-ua.com` for `/api/products`, `/api/upload`, etc.

## PostMessage Contract

### Customiser → Parent (Wix)

**Message shape:**
```typescript
{
  source: "udo-craft/customizer",
  type: "ready" | "add-to-cart" | "close" | "error",
  product?: { id, slug, name },
  design?: { ... },
  message?: string
}
```

**Types:**

- **ready**: Customiser loaded for product. Sent on mount.
- **add-to-cart**: User finished designing. `design` object contains size, quantity, layers, mockup URL, pricing.
- **close**: User clicked close (optional; not currently sent).
- **error**: Fatal error loading product or resources.

Always validate `event.origin` before processing.

### Parent → Customiser (Future)

Currently not used, but can extend:
- Close signal from parent
- Pre-load a saved design

## Cart & Payment Integration

### Path A: Wix Cart (Recommended)

Add print size/type as Wix product variants so the price can flow through Wix checkout:

| Variant Name | Wix Option | Price Modifier |
| --- | --- | --- |
| DTF Small | Print Size: Small | +150 UAH |
| DTF Medium | Print Size: Medium | +250 UAH |
| DTF Large | Print Size: Large | +350 UAH |

Then map `design.printSides[0].sizeLabel` → Wix variant selection.

**Pro**: One checkout, one payment system.  
**Con**: Requires duplicating print pricing in Wix product setup.

Generate the variant table from `print_type_pricing` API endpoint to keep it in sync.

### Path B: Linked Checkout (Alternative)

If Wix cart becomes too complex, link users to your checkout:
- Send `mockupUrl`, `design` JSON to URL params
- Your `/order` page reads them and pre-fills the cart

Trade-off: Users see two payment systems, but maximum flexibility.

## Troubleshooting

### "Module not found" / blank iframe

- Check `origin` query param matches your Wix domain
- Verify CORS headers: `curl -I https://udocraft.app/api/products` should show `Access-Control-Allow-Origin: https://udo-ua.com`

### PostMessage not received

- Check browser console for CORS errors
- Verify `event.origin` check in your Velo code (must be `https://udocraft.app`)
- Check Network tab: iframe should load, API calls should have `Access-Control-Allow-Origin` headers

### Price doesn't match in Wix cart

- Confirm `design.totalCents` calculation: `(unitCents + printCents) × quantity`
- Check print pricing in Supabase `print_type_pricing` table
- Verify Wix variant prices match your pricing table

## Files Changed

- **next.config.mjs**: Added CSP `frame-ancestors`, CORS headers for `/embed/*` and APIs
- **middleware.ts**: No changes (rate limiting already in place)
- **src/app/[locale]/embed/_lib/embed-bridge.ts**: PostMessage contract (pre-existing)
- **src/app/[locale]/embed/_lib/loadCatalog.ts**: Catalog loader (pre-existing)
- **src/app/[locale]/embed/customize/[productId]/page.tsx**: Embed entry point (new)
- **src/app/[locale]/embed/customize/[productId]/_components/EmbedCustomizer.tsx**: Wrapper component (new)
- **src/app/[locale]/order/_main.tsx**: Added `isEmbed` mode to suppress checkout UI and send PostMessage

## URL Format

```
https://udocraft.app/[locale]/embed/customize/[productId]?origin=[PARENT_ORIGIN]
```

Example:
```
https://udocraft.app/uk/embed/customize/f5e0f0d4-205d-4f66-98e3-bfcb41ae95da?origin=https%3A%2F%2Fudo-ua.com
```

The `origin` parameter is **required**; it tells the embed which parent to send PostMessages to.

## Security Notes

- PostMessage always uses `event.origin` check on both sides
- iframe is restricted to `udo-ua.com` only via CORS
- CSP prevents frame embedding anywhere else
- No authentication required (public product catalog)
- File uploads are rate-limited (10 req/IP/60s) on `/api/upload`
