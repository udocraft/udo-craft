# Wix Embed Implementation Checklist

## Pre-Deployment

- [ ] Verify CORS config in `next.config.mjs` has correct Wix domain (`udo-ua.com`)
- [ ] Type check passes: `npx tsc --noEmit`
- [ ] No TypeScript errors in `/embed/customize/[productId]/` route
- [ ] Test build locally: `npm run build`

## Wix Setup

- [ ] Create CMS collection: `Customizer-Products` with fields:
  - `wixProductId` (text, required) — Wix product ID
  - `customiserId` (text, required) — Customiser product ID or slug
  - `customiserName` (text) — Product name in customiser

- [ ] Populate CMS: Map each Wix product to customiser product

- [ ] Add "Customize" button to product page

- [ ] Add Velo event listener code (see WIX_INTEGRATION.md)

- [ ] Test customiser opens when button clicked

## Pricing Integration (Optional)

**If using Path A (Wix variants for print sizes):**

- [ ] Export print pricing from Supabase: `select * from print_type_pricing`
- [ ] Create Wix product variants for each print size/type
- [ ] Set variant prices based on export
- [ ] Update Velo code to map `design.printSides` to variant selection

**If using Path B (Linked checkout):**

- [ ] No action needed; users add to their checkout instead

## Go-Live

- [ ] Deploy code to production
- [ ] Verify iframe loads on staging Wix site
- [ ] Test full flow: customize → add to cart → see in Wix cart
- [ ] Check Network tab for CORS errors (should have `Access-Control-Allow-Origin` header)
- [ ] Monitor logs for any embed-related errors

## Troubleshooting

| Issue | Check |
| --- | --- |
| Iframe doesn't load | Is `origin` query param correct? Does CORS header appear in Network tab? |
| PostMessage not received | Is Velo listener code correct? Check `event.origin` validation. |
| Blank customiser | Are API calls succeeding? Check Network tab for 404s on `/api/products`, etc. |
| Price mismatch | Confirm `printCents` calculation in embed. If using variants, verify they're set in Wix. |
| Upload fails | Check rate limit: 10 uploads per IP per 60 seconds. |

## Docs

- **[WIX_INTEGRATION.md](./WIX_INTEGRATION.md)** — Full integration guide with code examples
- **[EMBED_IMPLEMENTATION.md](./EMBED_IMPLEMENTATION.md)** — Technical summary of changes
