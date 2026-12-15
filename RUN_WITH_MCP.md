# ⚡ Run Wix Integration Setup WITH MCP

Since you have the Wix MCP configured, **you can run this directly** to set up everything automatically.

## What You Need

✓ Wix MCP configured: `~/.kiro/settings/mcp.json`  
✓ Wix site ID: `f5e0f0d4-205d-4f66-98e3-bfcb41ae95da`  
✓ Kiro CLI or Kiro IDE with MCP access  

## Option 1: Use Kiro CLI (Fastest)

Open a terminal in Kiro and run this prompt directly:

```
Using the Wix MCP, perform these exact tasks:

1. Create a CMS collection called "Customizer-Products" with fields:
   - wixProductId (text, required)
   - customiserId (text, required)
   - customiserName (text, optional)

2. Add this product mapping to the collection:
   - wixProductId: c9dcb114-625e-4ab1-a343-7d3d8923b5b2
   - customiserId: f5e0f0d4-205d-4f66-98e3-bfcb41ae95da
   - customiserName: Футболка Base

3. Create/update the product page at /products/[slug] with:
   - A button with ID "customizeButton" and label "Customize"
   - Velo event listener that:
     a) On button click: looks up customiserId from CMS collection
     b) Opens iframe: https://udocraft.app/uk/embed/customize/[customiserId]?origin=[origin]
     c) Listens for PostMessage from iframe (validate event.origin === 'https://udocraft.app')
     d) On "add-to-cart" message: adds item to Wix cart with design metadata

4. Verify the setup completed successfully

Report: success/failure for each step
```

## Option 2: Use Kiro Task

If you have `.kiro/tasks.md` set up:

```bash
kiro task "Setup Wix Customizer Integration"
```

This will trigger the MCP setup automatically.

## Option 3: Use This Script (If Kiro API available)

Create and run `setup-wix.ts` in your Kiro workspace:

```typescript
import { wixMCP } from '@kiro/mcp-wix';

async function setupWix() {
  const siteId = 'f5e0f0d4-205d-4f66-98e3-bfcb41ae95da';
  
  // Step 1: Create CMS collection
  console.log('Creating CMS collection...');
  await wixMCP.createCMSCollection(siteId, {
    name: 'Customizer-Products',
    displayName: 'Customizer Products',
    fields: [
      { key: 'wixProductId', type: 'text', required: true },
      { key: 'customiserId', type: 'text', required: true },
      { key: 'customiserName', type: 'text' }
    ]
  });
  console.log('✅ CMS collection created');
  
  // Step 2: Add product mapping
  console.log('Adding product mapping...');
  await wixMCP.insertCMSItem(siteId, 'Customizer-Products', {
    wixProductId: 'c9dcb114-625e-4ab1-a343-7d3d8923b5b2',
    customiserId: 'f5e0f0d4-205d-4f66-98e3-bfcb41ae95da',
    customiserName: 'Футболка Base'
  });
  console.log('✅ Product mapping added');
  
  // Step 3: Deploy Velo code
  console.log('Deploying Velo code...');
  const veloCode = `
import wix from 'wix-api';

$w.onReady(async function () {
  const customizeBtn = $w('#customizeButton');
  
  customizeBtn.onClick(() => {
    openCustomizer();
  });
  
  window.addEventListener('message', (event) => {
    if (event.origin !== 'https://udocraft.app') return;
    if (event.data?.source !== 'udo-craft/customizer') return;
    
    if (event.data.type === 'add-to-cart') {
      handleAddToCart(event.data.design);
    }
  });
});

async function openCustomizer() {
  const productId = $w('#productPage').product._id;
  const response = await wix.query('Customizer-Products')
    .where(wix.query.eq('wixProductId', productId))
    .find();
  
  if (!response.items || response.items.length === 0) return;
  
  const customiserId = response.items[0].customiserId;
  const embedUrl = \`https://udocraft.app/uk/embed/customize/\${customiserId}?origin=\${encodeURIComponent(window.location.origin)}\`;
  
  showCustomiserModal(embedUrl);
}

async function handleAddToCart(design) {
  const lineItem = {
    productId: design.productId,
    quantity: design.quantity,
    customFields: [
      { key: 'mockup_url', value: design.mockupUrl || '' },
      { key: 'design_json', value: JSON.stringify(design) }
    ]
  };
  
  await wix.ecom.cart.addItems([lineItem]);
  setTimeout(() => closeCustomiserModal(), 1000);
}

function showCustomiserModal(iframeUrl) {
  $w('#customiserContent').html = \`<iframe src="\${iframeUrl}" style="width:100%;height:100%;border:none;"></iframe>\`;
  $w('#customiserModal').show();
}

function closeCustomiserModal() {
  $w('#customiserModal').hide();
}
  `;
  
  await wixMCP.deployVeloCode(siteId, '/products/[slug]', veloCode);
  console.log('✅ Velo code deployed');
  
  console.log('\n🎉 Setup complete!');
}

setupWix().catch(console.error);
```

Run with: `kiro run setup-wix.ts`

## What Gets Created

After running any of these options:

✅ **CMS Collection:** `Customizer-Products`  
✅ **Product Mapping:** Wix product → Customiser product  
✅ **Customize Button:** Appears on product page  
✅ **Event Listener:** Handles PostMessage from embed  
✅ **Integration:** Complete, ready to test  

## Test It

1. Go to: `https://udo-ua.com/products/футболка-базова`
2. Click "Customize" button
3. Iframe should load with customiser
4. Design something
5. Click "Add to Cart"
6. Check Wix cart — item should appear with mockup image

## If It Works

✅ You're done! Integration complete.

## If It Doesn't Work

Check:
1. Network tab → Look for CORS errors (should NOT be there)
2. Browser console → Look for PostMessage validation warnings
3. Wix site console → Check if button click handler ran
4. CMS collection → Verify product mapping exists

See **WIX_INTEGRATION.md** for troubleshooting.

---

**Next: Run one of the options above with your Wix MCP, then test!**
