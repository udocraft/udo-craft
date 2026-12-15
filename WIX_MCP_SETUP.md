# Wix MCP Setup Script

This guide uses the Wix MCP to automatically set up the product customiser integration on your Wix store.

## Prerequisites

1. Wix MCP configured in Kiro: `~/.kiro/settings/mcp.json`
2. Wix site ID: `f5e0f0d4-205d-4f66-98e3-bfcb41ae95da` (udo-ua.com)
3. API key with permissions to modify CMS and pages

## Step 1: Create CMS Collection

Using the Wix MCP, create a collection to map Wix products to customiser products.

**Collection Name:** `Customizer-Products`

**Fields:**
```
- wixProductId: Text (Required) - Wix product ID
- customiserId: Text (Required) - Customiser product ID/slug
- customiserName: Text - Display name in customiser
```

**MCP Call:**
```javascript
// Use wix-mcp-remote.CreateCMSCollection
{
  "collectionName": "Customizer-Products",
  "displayName": "Customizer Products",
  "description": "Maps Wix products to customiser product IDs",
  "fields": [
    {
      "key": "wixProductId",
      "type": "text",
      "displayName": "Wix Product ID",
      "required": true
    },
    {
      "key": "customiserId",
      "type": "text",
      "displayName": "Customiser Product ID",
      "required": true
    },
    {
      "key": "customiserName",
      "type": "text",
      "displayName": "Customiser Name",
      "required": false
    }
  ]
}
```

## Step 2: Add Product Mappings

Add rows to map existing Wix products to customiser products.

**Example mapping:**

| wixProductId | customiserId | customiserName |
| --- | --- | --- |
| c9dcb114-625e-4ab1-a343-7d3d8923b5b2 | f5e0f0d4-205d-4f66-98e3-bfcb41ae95da | Футболка Base |

**MCP Call:**
```javascript
// Use wix-mcp-remote.InsertCMSItem
{
  "collectionId": "Customizer-Products",
  "item": {
    "wixProductId": "c9dcb114-625e-4ab1-a343-7d3d8923b5b2",
    "customiserId": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
    "customiserName": "Футболка Base"
  }
}
```

Repeat for each product you want to customise.

## Step 3: Update Product Page

Modify the product page template to add the "Customize" button and event listener.

**Page Path:** `/products/[slug]`

**Add to page code:**

```typescript
import { local } from 'wix-storage';
import wix from 'wix-api';

$w.onReady(async function () {
  const customizeBtn = $w('#customizeButton'); // Your button element ID
  
  if (!customizeBtn) return; // Button not on page
  
  customizeBtn.onClick(() => {
    openCustomizer();
  });
  
  // Listen for messages from customiser iframe
  window.addEventListener('message', (event) => {
    // Always validate origin first
    if (event.origin !== 'https://udocraft.app') {
      console.warn('Message from untrusted origin:', event.origin);
      return;
    }
    
    // Validate source
    if (event.data?.source !== 'udo-craft/customizer') {
      console.warn('Invalid message source:', event.data?.source);
      return;
    }
    
    console.log('Customiser message:', event.data.type);
    
    if (event.data.type === 'ready') {
      console.log('Customiser ready for:', event.data.product?.name);
    }
    
    if (event.data.type === 'add-to-cart') {
      handleAddToCart(event.data.design);
    }
    
    if (event.data.type === 'error') {
      console.error('Customiser error:', event.data.message);
      showNotification('Error in customiser: ' + event.data.message, 'error');
    }
  });
});

async function openCustomizer() {
  try {
    const productId = $w('#productPage').product._id;
    
    // Look up customiser product ID from CMS
    const response = await wix.query('Customizer-Products')
      .where(wix.query.eq('wixProductId', productId))
      .find();
    
    if (!response.items || response.items.length === 0) {
      console.warn('Product not in customiser catalog');
      showNotification('This product cannot be customised yet', 'warning');
      return;
    }
    
    const customiserId = response.items[0].customiserId;
    const embedUrl = `https://udocraft.app/uk/embed/customize/${customiserId}?origin=${encodeURIComponent(window.location.origin)}`;
    
    // Show modal with iframe
    showCustomiserModal(embedUrl);
    
  } catch (error) {
    console.error('Failed to open customiser:', error);
    showNotification('Failed to load customiser', 'error');
  }
}

async function handleAddToCart(design) {
  try {
    console.log('Adding to cart:', {
      product: design.productName,
      size: design.size,
      quantity: design.quantity,
      price: (design.totalCents / 100).toFixed(2)
    });
    
    // Find or create variant for print size
    const variantId = findVariantForPrintSize(design.printSides[0]?.sizeLabel);
    
    // Build cart item
    const lineItem = {
      productId: design.productId,
      quantity: design.quantity,
      variantId: variantId,
      customFields: [
        {
          key: 'mockup_url',
          value: design.mockupUrl || ''
        },
        {
          key: 'design_json',
          value: JSON.stringify(design)
        },
        {
          key: 'design_note',
          value: design.itemNote || ''
        }
      ]
    };
    
    // Add to cart
    await wix.ecom.cart.addItems([lineItem]);
    
    console.log('Added to cart successfully');
    showNotification(`Added ${design.quantity} × ${design.productName} to cart`, 'success');
    
    // Close modal after delay
    setTimeout(() => {
      closeCustomiserModal();
    }, 1000);
    
  } catch (error) {
    console.error('Failed to add to cart:', error);
    showNotification('Failed to add to cart: ' + error.message, 'error');
  }
}

function findVariantForPrintSize(sizeLabel) {
  // Map print size label to Wix variant ID
  // Examples: "DTF Small" -> variantId_1, "DTF Medium" -> variantId_2
  
  const sizeToVariant = {
    'DTF Small': 'variantId_1',
    'DTF Medium': 'variantId_2',
    'DTF Large': 'variantId_3',
    // Add more mappings as needed
  };
  
  return sizeToVariant[sizeLabel] || null;
}

function showNotification(message, type) {
  // Use Wix notification or custom toast
  wix.notify.notify(message, {
    actionText: 'Got it',
    type: type, // 'success', 'error', 'warning'
    timeout: 3000
  });
}

function showCustomiserModal(iframeUrl) {
  // Create and show modal with iframe
  const modal = $w('#customiserModal'); // Your modal ID
  
  const iframe = document.createElement('iframe');
  iframe.src = iframeUrl;
  iframe.style.width = '100%';
  iframe.style.height = '100%';
  iframe.style.border = 'none';
  
  // Add iframe to modal
  const modalContent = $w('#customiserContent'); // Modal content container
  modalContent.html = `<iframe src="${iframeUrl}" style="width:100%;height:100%;border:none;"></iframe>`;
  
  modal.show();
}

function closeCustomiserModal() {
  const modal = $w('#customiserModal');
  modal.hide();
}
```

## Step 4: Create Print Size Variants (Optional)

If using **Path A** (Wix variants), create variants for each print size:

**MCP Call:**
```javascript
// Use wix-mcp-remote.UpdateProduct
{
  "productId": "c9dcb114-625e-4ab1-a343-7d3d8923b5b2",
  "variants": [
    {
      "id": "variantId_1",
      "name": "DTF Small",
      "price": 1140, // 990 (base) + 150 (print)
      "sku": "футболка-базова-dtf-s"
    },
    {
      "id": "variantId_2",
      "name": "DTF Medium",
      "price": 1240, // 990 + 250
      "sku": "футболка-базова-dtf-m"
    },
    {
      "id": "variantId_3",
      "name": "DTF Large",
      "price": 1340, // 990 + 350
      "sku": "футболка-базова-dtf-l"
    }
  ]
}
```

## Step 5: Verify Setup

Test the integration:

1. **On product page:**
   - Click "Customize" button
   - Iframe should load (check Network tab)
   - Customiser should show

2. **In customiser:**
   - Design something
   - Click "Add to Cart"
   - Browser console should show "Adding to cart..."

3. **Back on Wix:**
   - Modal should close
   - Notification should show success
   - Cart should update

4. **In browser console:**
   - No CORS errors
   - No CSP violations
   - PostMessage should log

## MCP Commands Reference

| Task | MCP Call |
| --- | --- |
| Create collection | `wix-mcp-remote.CreateCMSCollection` |
| Add item to collection | `wix-mcp-remote.InsertCMSItem` |
| Query collection | `wix-mcp-remote.QueryCMS` |
| Update product | `wix-mcp-remote.UpdateProduct` |
| Add button to page | `wix-mcp-remote.ModifyPage` |
| Deploy code | `wix-mcp-remote.DeploySite` |

## Troubleshooting

| Issue | Solution |
| --- | --- |
| "Product not in customiser catalog" | Add mapping to Customizer-Products collection |
| Iframe doesn't load | Check CORS headers in Network tab, verify origin param |
| PostMessage not received | Check origin validation in Velo code |
| Cart doesn't update | Check variant ID mapping, verify wix.ecom.cart call |

## Next: Deploy to Production

Once staging tests pass:

1. Run: `wix-mcp-remote.DeploySite`
2. Verify on production Wix site
3. Monitor for errors

---

**Documentation:** See WIX_INTEGRATION.md for detailed troubleshooting and security notes.
