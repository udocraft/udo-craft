# Wix Integration Architecture

## System Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                      Wix Store (udo-ua.com)                     │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Product Page (Classic Editor + Velo)                   │  │
│  │  ┌──────────────┐                                        │  │
│  │  │ [Customize]  │                                        │  │
│  │  │   Button     │                                        │  │
│  │  └──────┬───────┘                                        │  │
│  │         │                                                │  │
│  │  ┌──────▼─────────────────────────────────────────────┐ │  │
│  │  │  Iframe                                           │ │  │
│  │  │  src=https://udocraft.app/uk/embed/customize/... │ │  │
│  │  └──────┬─────────────────────────────────────────────┘ │  │
│  │         │                                                │  │
│  │  ┌──────▼─────────────────────────────────────────────┐ │  │
│  │  │  Velo Event Listener                              │ │  │
│  │  │  window.addEventListener('message', ...)         │ │  │
│  │  │  Receives PostMessage from embed                  │ │  │
│  │  │  Adds design to Wix cart                          │ │  │
│  │  └──────────────────────────────────────────────────┘ │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
     ▲                                        │
     │                                        │ CORS
     │                                        │ Access-Control-Allow-Origin
     │ PostMessage                            ▼
     │                    ┌─────────────────────────────────────┐
     │                    │  udocraft.app                       │
     │                    │  ┌───────────────────────────────┐  │
     │                    │  │ /uk/embed/customize/[productId] │  │
     │                    │  │                               │  │
     │                    │  │  ┌─────────────────────────┐  │  │
     │                    │  │  │ OrderPageInner          │  │  │
     │                    │  │  │ isEmbed=true            │  │  │
     │                    │  │  │                         │  │  │
     │                    │  │  │ ┌─────────────────────┐ │  │  │
     │                    │  │  │ │ Customizer.tsx      │ │  │  │
     │                    │  │  │ │ (canvas, layers)    │ │  │  │
     │                    │  │  │ └─────────────────────┘ │  │  │
     │                    │  │  │                         │  │  │
     │                    │  │  │ NO checkout UI         │  │  │
     │                    │  │  │ NO cart panel          │  │  │
     │                    │  │  └─────────────────────────┘  │  │
     │                    │  │                               │  │
     │                    │  └───────────────────────────────┘  │
     │                    │                                     │
     │                    │  ┌───────────────────────────────┐  │
     │                    │  │ /api/* endpoints              │  │
     │                    │  │ - /api/products              │  │
     │                    │  │ - /api/print-zones           │  │
     │                    │  │ - /api/materials             │  │
     │                    │  │ - /api/product-color-variants│  │
     │                    │  │ - /api/upload               │  │
     │                    │  │ - /api/print-type-pricing   │  │
     │                    │  │                              │  │
     │                    │  │ All have CORS headers        │  │
     │                    │  │ Access-Control-Allow-Origin  │  │
     │                    │  └───────────────────────────────┘  │
     │                    └─────────────────────────────────────┘
     │                                   │
     │                                   │ Supabase
     │                                   ▼
     │                    ┌─────────────────────────────────────┐
     │                    │  Supabase Database                  │
     │                    │  - products                         │
     │                    │  - print_zones                      │
     │                    │  - materials                        │
     │                    │  - product_color_variants           │
     │                    │  - print_type_pricing               │
     │                    │  - attachments (storage)            │
     │                    └─────────────────────────────────────┘
     │
     └────────────────────────────────────────────────────────────
      (Design data: { productId, size, color, qty, price, mockup })
```

## Security Model

### CORS

```
Request from iframe → udocraft.app API
├─ Origin: https://udo-ua.com
├─ Check CORS header: Access-Control-Allow-Origin: https://udo-ua.com
└─ ✓ Allowed
```

### CSP (Content Security Policy)

```
iframe tag in HTML
├─ src: https://udocraft.app/embed/...
├─ Check frame-ancestors: 'self' https://udo-ua.com
└─ ✓ Allowed
```

### PostMessage

```
iframe.contentWindow.postMessage(message, embedParentOrigin)
├─ parent validates: event.origin === 'https://udocraft.app'
├─ parent checks: data.source === 'udo-craft/customizer'
└─ ✓ Trusted
```

## Data Flow: "Add to Cart"

```
1. User in customiser clicks "Finish & Add to Cart"
   └─ Customizer.onAdd(CartItem) called

2. OrderPageInner.handleAddItem(CartItem)
   ├─ Check: isEmbed === true
   ├─ Build EmbedDesign from CartItem
   ├─ Call: postToParent({ type: 'add-to-cart', design }, embedParentOrigin)
   └─ Design sent via window.parent.postMessage()

3. Wix page receives message
   ├─ Check: event.origin === 'https://udocraft.app'
   ├─ Check: event.data.source === 'udo-craft/customizer'
   ├─ Check: event.data.type === 'add-to-cart'
   └─ Process event.data.design

4. Velo code adds to Wix cart
   ├─ Map design fields to Wix line item
   ├─ Add mockup image URL as custom field (or via metadata)
   ├─ Set quantity, variant (if using Path A)
   └─ cart.addItem() / cart.updateCart()

5. User continues to Wix checkout
   └─ Wix handles payment, shipping, order fulfillment
```

## Product Matching: Wix → Customiser

```
Wix Store                          Customiser

Product Page
├─ ID: c9dcb114-625e-4ab1-a343-7d3d8923b5b2
├─ Name: Футболка Base
└─ Price: 990 UAH

                          ↓ CMS Lookup ↓

Wix CMS: Customizer-Products
├─ wixProductId: c9dcb114-625e-4ab1-a343-7d3d8923b5b2
└─ customiserId: f5e0f0d4-205d-4f66-98e3-bfcb41ae95da

                          ↓ Open Embed ↓

https://udocraft.app/uk/embed/customize/f5e0f0d4-205d-4f66-98e3-bfcb41ae95da

                          ↓ Load Product ↓

Supabase Products
├─ ID: f5e0f0d4-205d-4f66-98e3-bfcb41ae95da
├─ Slug: футболка-базова
├─ Name: Футболка Base (Customiser)
├─ Base Price: 99000 (cents) = 990 UAH
└─ Image: s3://...

                          ↓ Customise ↓

User picks:
- Size: M
- Color: Red
- Quantity: 2
- Print: DTF Small

                          ↓ Pricing ↓

Supabase print_type_pricing
├─ print_type: DTF
├─ size: Small
├─ price_cents: 15000 = 150 UAH
└─ Total: (99000 + 15000) × 2 = 228000 cents = 2280 UAH

                          ↓ Post to Wix ↓

Design:
{
  productId: f5e0f0d4-205d-4f66-98e3-bfcb41ae95da,
  productSlug: футболка-базова,
  productName: Футболка Base,
  size: M,
  color: Red,
  quantity: 2,
  unitCents: 99000,
  printCents: 15000,
  totalCents: 228000,
  mockupUrl: s3://...,
  ...
}
```

## Two Pricing Paths

### Path A: Wix Variants (Recommended)

```
Wix Product: Футболка Base
├─ Base: 990 UAH
├─ Variant: DTF Small (+150 UAH)
├─ Variant: DTF Medium (+250 UAH)
└─ Variant: DTF Large (+350 UAH)

Velo receives design → maps size to variant → adds line item with variant
└─ Wix cart shows correct total automatically
```

**Pros:**
- Single Wix checkout
- Automatic tax calculation
- Familiar Wix flow

**Cons:**
- Requires duplicating print pricing in Wix
- Must keep Wix variants in sync with Supabase

### Path B: Linked Checkout

```
iframe → "Add to Cart" → parent closes iframe
        ↓
Parent redirects to: https://udocraft.app/order?design=JSON
        ↓
Your checkout page pre-fills cart with design
        ↓
User pays on udocraft.app, not Wix
```

**Pros:**
- No Wix catalog changes needed
- Full control over pricing & layout

**Cons:**
- Two checkouts, two payment systems
- Split analytics
- Users leave Wix site

---

## Fallback: No Customiser

If a Wix product is not in the CMS mapping, the "Customize" button doesn't show, or shows disabled:

```
Velo code: if (!customiserId) {
  customizeBtn.hide();
}
```

Users can still buy the base product without customisation.
