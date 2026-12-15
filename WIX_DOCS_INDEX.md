# Wix Integration Documentation Index

A complete guide for embedding the product customiser into the Wix store at `udo-ua.com`.

## 📚 Documentation Map

### For Everyone

**[README_WIX.md](./README_WIX.md)** (5 min read)
- Quick overview of what was built
- Simple 4-step user flow
- Pricing options explained
- Troubleshooting guide
- **Start here if you're new to this integration**

---

### For Wix Team

**[WIX_INTEGRATION.md](./WIX_INTEGRATION.md)** (15 min read)
- Full setup instructions
- Velo page code example (copy-paste ready)
- CMS collection schema
- PostMessage contract details
- Troubleshooting by error message
- **Use this to implement the integration**

**[WIX_EMBED_CHECKLIST.md](./WIX_EMBED_CHECKLIST.md)** (5 min read)
- Pre-deployment checklist
- Wix setup checklist
- Pricing integration options
- Go-live steps
- **Use this before deploying to production**

---

### For Architects

**[WIX_ARCHITECTURE.md](./WIX_ARCHITECTURE.md)** (20 min read)
- System flow diagram
- Security model (CORS, CSP, PostMessage)
- Data flow: "Add to Cart" sequence
- Product matching flow
- Two pricing paths explained
- Fallback for non-customisable products
- **Use this to understand the system design**

---

### For Developers

**[EMBED_IMPLEMENTATION.md](./EMBED_IMPLEMENTATION.md)** (10 min read)
- What was built (high level)
- Technical summary of changes
- PostMessage contract in TypeScript
- How the embed works
- Testing instructions
- Next steps (CMS, Wix setup, variants)
- **Use this to understand the implementation**

**[CODE_CHANGES_SUMMARY.md](./CODE_CHANGES_SUMMARY.md)** (15 min read)
- Detailed breakdown of each changed file
- Line-by-line code review
- Pre-existing files referenced (not changed)
- Testing checklist
- Backward compatibility notes
- Performance impact analysis
- Security checklist
- Deployment steps
- Rollback instructions
- **Use this for code review or rollback planning**

---

## 🚀 Quick Start Paths

### "I need to set up the Wix integration"
1. Read: [README_WIX.md](./README_WIX.md)
2. Follow: [WIX_INTEGRATION.md](./WIX_INTEGRATION.md)
3. Check off: [WIX_EMBED_CHECKLIST.md](./WIX_EMBED_CHECKLIST.md)

### "I need to understand the architecture"
1. Read: [WIX_ARCHITECTURE.md](./WIX_ARCHITECTURE.md)
2. Reference: [EMBED_IMPLEMENTATION.md](./EMBED_IMPLEMENTATION.md)

### "I need to review the code"
1. Check: [CODE_CHANGES_SUMMARY.md](./CODE_CHANGES_SUMMARY.md)
2. Run: `git diff` to see actual changes
3. Test: Type check with `npx tsc --noEmit`

### "I need to troubleshoot an issue"
1. Check: [README_WIX.md#troubleshooting](./README_WIX.md#troubleshooting)
2. Deep dive: [WIX_INTEGRATION.md#troubleshooting](./WIX_INTEGRATION.md#troubleshooting)

---

## 📋 What Was Changed

### Code Changes

| File | Type | Change |
| --- | --- | --- |
| `next.config.mjs` | Modified | CSP & CORS headers for Wix domain |
| `order/_main.tsx` | Modified | Added `isEmbed` mode, PostMessage integration |
| `embed/_lib/loadCatalog.ts` | Modified | TypeScript type fixes |
| `embed/customize/[productId]/page.tsx` | New | Embed entry point |
| `embed/customize/[productId]/_components/EmbedCustomizer.tsx` | New | Wrapper component |

**Code impact:** ~50 new lines, 100% backward compatible

### Documentation Files

| File | Purpose |
| --- | --- |
| README_WIX.md | Quick start guide |
| WIX_INTEGRATION.md | Full setup instructions |
| WIX_ARCHITECTURE.md | System design & security |
| EMBED_IMPLEMENTATION.md | Technical summary |
| CODE_CHANGES_SUMMARY.md | Detailed code review |
| WIX_EMBED_CHECKLIST.md | Go-live checklist |
| WIX_DOCS_INDEX.md | This file |

---

## ✅ Implementation Status

| Component | Status |
| --- | --- |
| Embed route (`/embed/customize/[productId]`) | ✓ Complete |
| Customiser UI (fabric.js, canvas, layers) | ✓ 100% reused |
| PostMessage integration | ✓ Complete |
| Security headers (CORS, CSP) | ✓ Complete |
| Type safety (`tsc --noEmit`) | ✓ Verified |
| Documentation | ✓ Complete |
| Wix integration code | ⏳ Pending (Wix team) |
| CMS collection setup | ⏳ Pending (Wix team) |
| Go-live testing | ⏳ Pending (QA) |

---

## 🔐 Security

- ✓ CORS restricted to `udo-ua.com`
- ✓ CSP `frame-ancestors` restricted to `udo-ua.com`
- ✓ X-Frame-Options relaxed only for `/embed/*` routes
- ✓ PostMessage validates `event.origin` and `data.source`
- ✓ File uploads rate-limited (10 req/60s)
- ✓ No secrets exposed in embed
- ✓ No authentication bypass

See [WIX_ARCHITECTURE.md#security-model](./WIX_ARCHITECTURE.md#security-model) for details.

---

## 🎯 Key Concepts

### PostMessage Contract
Customiser → Wix via PostMessage. Always validate `event.origin`.

```typescript
{
  source: "udo-craft/customizer",
  type: "ready" | "add-to-cart" | "error",
  product?: { id, slug, name },
  design?: { ... }
}
```

### Product Matching
Wix product ID → CMS lookup → Customiser product ID → Open embed

### Pricing Options
- **Path A** (recommended): Add print sizes as Wix variants, let Wix cart calculate total
- **Path B** (alternative): Redirect to your checkout, full control over pricing

---

## 📞 Questions?

| Question | Answer In |
| --- | --- |
| What is this? | [README_WIX.md](./README_WIX.md) |
| How do I set it up? | [WIX_INTEGRATION.md](./WIX_INTEGRATION.md) |
| How does it work? | [WIX_ARCHITECTURE.md](./WIX_ARCHITECTURE.md) |
| What code changed? | [CODE_CHANGES_SUMMARY.md](./CODE_CHANGES_SUMMARY.md) |
| What's broken? | [README_WIX.md#troubleshooting](./README_WIX.md#troubleshooting) |
| Am I ready to deploy? | [WIX_EMBED_CHECKLIST.md](./WIX_EMBED_CHECKLIST.md) |

---

## 🚦 Next Steps

1. **Coordinate with Wix team** to:
   - Create CMS collection: `Customizer-Products`
   - Map Wix products to customiser products
   - Add Velo event listener code
   - Add "Customize" button to product page

2. **Choose pricing path** (A or B):
   - Path A: Create Wix variants for print sizes
   - Path B: Redirect to your checkout

3. **Test on staging** Wix site:
   - Verify iframe loads
   - Verify PostMessage works
   - Verify cart updates correctly
   - Check CORS headers in Network tab

4. **Deploy to production**:
   - Follow [WIX_EMBED_CHECKLIST.md](./WIX_EMBED_CHECKLIST.md)

---

**Last updated:** 2025-01-10  
**Status:** Ready for Wix integration
