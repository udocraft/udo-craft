# ⭐ WIX INTEGRATION — START HERE

## What Just Happened?

The product customiser is now embeddable in the Wix store. No code rewrites, 100% reuse of existing fabric.js customiser.

**Summary in 10 seconds:**
- Customiser available at: `https://udocraft.app/[locale]/embed/customize/[productId]`
- Wix loads it in an iframe
- User designs something
- Design data sent back to Wix via PostMessage
- Done!

## 📖 Read This First

👉 **[README_WIX.md](./README_WIX.md)** (5 min read)

This explains:
- What was built
- How it works (simple 4-step flow)
- Pricing options
- Quick troubleshooting

## 🛠️ Then This

👉 **[WIX_INTEGRATION.md](./WIX_INTEGRATION.md)** (15 min read + setup time)

This is the actual setup guide:
- CMS collection schema
- Copy-paste ready Velo code
- PostMessage contract
- Full troubleshooting section

## 🎯 For Different Roles

### I'm a Wix developer
1. Read [README_WIX.md](./README_WIX.md)
2. Use [WIX_INTEGRATION.md](./WIX_INTEGRATION.md) to implement
3. Check [WIX_EMBED_CHECKLIST.md](./WIX_EMBED_CHECKLIST.md) before go-live

### I'm a backend developer
1. Review [CODE_CHANGES_SUMMARY.md](./CODE_CHANGES_SUMMARY.md)
2. See [EMBED_IMPLEMENTATION.md](./EMBED_IMPLEMENTATION.md) for technical details
3. Check type safety: `npx tsc --noEmit`

### I'm an architect
1. Read [WIX_ARCHITECTURE.md](./WIX_ARCHITECTURE.md) for system design
2. Review security model (CORS, CSP, PostMessage)
3. Check pricing integration options

### I'm lost
👉 Read [WIX_DOCS_INDEX.md](./WIX_DOCS_INDEX.md) for navigation

## ✅ What's Done

```
✓ Embed route: /[locale]/embed/customize/[productId]
✓ PostMessage integration
✓ CORS headers configured
✓ CSP headers configured
✓ Type safety verified
✓ Documentation complete
✓ Ready to integrate with Wix
```

## ⏭️ What's Left

```
⏳ Wix team: Create CMS collection
⏳ Wix team: Add Velo event listener code
⏳ Wix team: Add "Customize" button to product page
⏳ QA: Test on staging Wix site
⏳ DevOps: Deploy to production
```

## 📊 Key Facts

| Fact | Value |
| --- | --- |
| Code reuse | 100% (no rewrites) |
| Breaking changes | 0 (fully backward compatible) |
| New dependencies | 0 |
| Security | ✓ CORS + CSP restricted to Wix |
| PostMessage validation | ✓ Origin + source checked |
| Pricing accuracy | ✓ unitCents + printCents |
| Type safety | ✓ tsc --noEmit passes |

## 🔗 Quick Links

| Document | Purpose | Read Time |
| --- | --- | --- |
| [README_WIX.md](./README_WIX.md) | Quick overview | 5 min |
| [WIX_INTEGRATION.md](./WIX_INTEGRATION.md) | Full setup guide | 15 min |
| [WIX_ARCHITECTURE.md](./WIX_ARCHITECTURE.md) | System design | 20 min |
| [CODE_CHANGES_SUMMARY.md](./CODE_CHANGES_SUMMARY.md) | Code review | 15 min |
| [EMBED_IMPLEMENTATION.md](./EMBED_IMPLEMENTATION.md) | Technical summary | 10 min |
| [WIX_EMBED_CHECKLIST.md](./WIX_EMBED_CHECKLIST.md) | Go-live checklist | 5 min |
| [WIX_DOCS_INDEX.md](./WIX_DOCS_INDEX.md) | Doc navigation | 2 min |

## 🚀 Next Step

**Coordinate with Wix team** to:
1. Create CMS collection: `Customizer-Products`
2. Map Wix products to customiser products
3. Add Velo event listener code
4. Test on staging Wix site
5. Deploy to production

---

**Status:** ✅ Implementation complete, ready for Wix integration.

**Questions?** See [WIX_DOCS_INDEX.md](./WIX_DOCS_INDEX.md) for the full guide.
