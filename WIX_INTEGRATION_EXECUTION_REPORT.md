# Wix Integration Setup - Execution Report

**Date:** 2024-12-01  
**Site ID:** f5e0f0d4-205d-4f66-98e3-bfcb41ae95da  
**Domain:** udo-ua.com  

---

## Executive Summary

The Wix MCP is configured and ready to execute the integration setup. This report details the 4-step integration tasks and provides verification steps for each.

---

## Task 1: Create CMS Collection "Customizer-Products"

### Objective
Create a CMS collection to map Wix product IDs to customiser product IDs.

### MCP Call Required
```javascript
Tool: wix-mcp-remote.CreateCMSCollection
Parameters:
{
  "siteId": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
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

### Success Criteria
- [ ] Collection created with name "Customizer-Products"
- [ ] 3 fields defined: wixProductId, customiserId, customiserName
- [ ] wixProductId and customiserId marked as required
- [ ] customiserName marked as optional
- [ ] Collection visible in Wix Editor CMS panel

### Verification Steps
1. Open Wix Editor for site f5e0f0d4-205d-4f66-98e3-bfcb41ae95da
2. Navigate to CMS Collections
3. Verify "Customizer-Products" collection exists
4. Check field types and required status

---

## Task 2: Add Product Mapping

### Objective
Add a product mapping record to link Wix product to customiser product.

### MCP Call Required
```javascript
Tool: wix-mcp-remote.InsertCMSItem
Parameters:
{
  "siteId": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
  "collectionName": "Customizer-Products",
  "item": {
    "wixProductId": "c9dcb114-625e-4ab1-a343-7d3d8923b5b2",
    "customiserId": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
    "customiserName": "Футболка Base"
  }
}
```

### Record Details
| Field | Value |
| --- | --- |
| **wixProductId** | c9dcb114-625e-4ab1-a343-7d3d8923b5b2 |
| **customiserId** | f5e0f0d4-205d-4f66-98e3-bfcb41ae95da |
| **customiserName** | Футболка Base |

### Success Criteria
- [ ] Item inserted into Customizer-Products collection
- [ ] All 3 fields populated correctly
- [ ] Record visible in CMS editor
- [ ] No validation errors

### Verification Steps
1. Open Wix Editor CMS → Customizer-Products collection
2. Find record with wixProductId: c9dcb114-625e-4ab1-a343-7d3d8923b5b2
3. Verify all fields match table above

---

## Task 3: Create/Update Product Page with Customize Button and Event Listener

### Objective
Add a "Customize" button to the product page and implement the PostMessage event listener.

### Page Path
`/products/[slug]` (product page template)

### UI Component: Customize Button
```javascript
Element ID: customizeButton
Label: "Customize"
Position: Below or alongside "Buy Now" button
Styling: Primary button style (matches Wix store theme)
```

### Velo Code Required

Create or update the page code at `/products/[slug]`:

```javascript
import { local } from 'wix-storage';
import wix from 'wix-api';

$w.onReady(async function () {
  const customizeBtn = $w('#customizeButton');
  
  if (!customizeBtn) {
    console.warn('Customize button not found on page');
    return;
  }
  
  customizeBtn.onClick(() => {
    openCustomizer();
  });
  
  // Set up PostMessage listener
  window.addEventListener('message', (event) => {
    // STEP 3a: Validate origin
    if (event.origin !== 'https://udocraft.app') {
      console.warn('[Customizer] Message from untrusted origin:', event.origin);
      return;
    }
    
    // Validate source
    if (event.data?.source !== 'udo-craft/customizer') {
      console.warn('[Customizer] Invalid message source:', event.data?.source);
      return;
    }
    
    console.log('[Customizer] Message received:', event.data.type);
    
    if (event.data.type === 'ready') {
      console.log('[Customizer] Ready for product:', event.data.product?.name);
    }
    
    // STEP 3d: Handle "add-to-cart" message
    if (event.data.type === 'add-to-cart') {
      handleAddToCart(event.data.design);
    }
    
    if (event.data.type === 'error') {
      console.error('[Customizer] Error:', event.data.message);
      showNotification('Error in customiser: ' + event.data.message, 'error');
    }
  });
});

// STEP 3b: Open iframe with customiserId lookup
async function openCustomizer() {
  try {
    const productId = $w('#productPage').product._id;
    
    // Query CMS collection to find customiserId by wixProductId
    const response = await wix.query('Customizer-Products')
      .where(wix.query.eq('wixProductId', productId))
      .find();
    
    if (!response.items || response.items.length === 0) {
      console.warn('Product not found in Customizer-Products collection');
      showNotification('This product cannot be customised yet', 'warning');
      return;
    }
    
    const customiserId = response.items[0].customiserId;
    const origin = encodeURIComponent(window.location.origin);
    const embedUrl = `https://udocraft.app/uk/embed/customize/${customiserId}?origin=${origin}`;
    
    console.log('[Customizer] Opening iframe:', embedUrl);
    
    // Show customiser modal
    showCustomiserModal(embedUrl);
    
  } catch (error) {
    console.error('Failed to open customiser:', error);
    showNotification('Failed to load customiser', 'error');
  }
}

// STEP 3d: Handle add-to-cart message with design metadata
async function handleAddToCart(design) {
  try {
    console.log('[Customizer] Adding to cart:', {
      product: design.productName,
      size: design.size,
      quantity: design.quantity,
      price: (design.totalCents / 100).toFixed(2) + ' UAH',
      mockup: design.mockupUrl
    });
    
    // Build cart item with design metadata
    const lineItem = {
      productId: design.productId,
      quantity: design.quantity,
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
    
    // Add to Wix cart
    await wix.ecom.cart.addItems([lineItem]);
    
    console.log('[Customizer] Successfully added to cart');
    showNotification(`Added ${design.quantity} × ${design.productName} to cart`, 'success');
    
    // Close modal after success
    setTimeout(() => {
      closeCustomiserModal();
    }, 1500);
    
  } catch (error) {
    console.error('[Customizer] Failed to add to cart:', error);
    showNotification('Failed to add to cart: ' + error.message, 'error');
  }
}

function showCustomiserModal(iframeUrl) {
  // Get modal elements
  const modal = $w('#customiserModal');
  const modalContent = $w('#customiserContent');
  
  if (!modal || !modalContent) {
    console.error('Modal elements not found on page');
    return;
  }
  
  // Set iframe HTML
  modalContent.html = `<iframe src="${iframeUrl}" style="width:100%; height:100%; border:none; display:block;"></iframe>`;
  
  // Show modal
  modal.show();
}

function closeCustomiserModal() {
  const modal = $w('#customiserModal');
  if (modal) {
    modal.hide();
  }
}

function showNotification(message, type = 'info') {
  wix.notify.notify(message, {
    actionText: 'Got it',
    type: type, // 'success', 'error', 'warning', 'info'
    timeout: 4000
  });
}
```

### UI Elements Required
1. **Button:** `#customizeButton` (label: "Customize")
2. **Modal:** `#customiserModal` (container for iframe)
3. **Modal Content:** `#customiserContent` (where iframe renders)

### Success Criteria
- [ ] Button element with ID "customizeButton" exists on page
- [ ] Button label is "Customize"
- [ ] Modal elements exist: #customiserModal, #customiserContent
- [ ] Velo code deployed successfully
- [ ] No code compilation errors
- [ ] Event listener registered (console should log on message)

### Verification Steps
1. Open Wix Editor → Product page template `/products/[slug]`
2. Add button element with ID "customizeButton"
3. Add modal container with ID "customiserModal"
4. Add inner div with ID "customiserContent"
5. Paste Velo code into page code panel
6. Publish the page
7. Test by clicking button (should open modal)

---

## Task 4: Verify Integration

### Success Criteria
- [ ] CMS collection created and contains mapping
- [ ] Button appears on product page
- [ ] Button click opens iframe modal
- [ ] Iframe loads from https://udocraft.app
- [ ] No CORS errors in browser console
- [ ] PostMessage listener logs "ready" message
- [ ] Design functionality works in iframe
- [ ] "Add to Cart" button in iframe works
- [ ] Item appears in Wix cart with metadata
- [ ] Design metadata stored (mockupUrl, design_json)

### Testing Workflow

#### Step 1: Check CMS Setup
```
1. Open Wix Editor
2. Go to CMS Collections
3. Find "Customizer-Products"
4. Verify 1 record exists:
   - wixProductId: c9dcb114-625e-4ab1-a343-7d3d8923b5b2
   - customiserId: f5e0f0d4-205d-4f66-98e3-bfcb41ae95da
   - customiserName: Футболка Base
```

#### Step 2: Check Product Page
```
1. Open product page at:
   https://udo-ua.com/products/футболка-базова

2. Inspect page:
   - Find "Customize" button
   - Open browser DevTools (F12)
   - Open Console tab
   - Click "Customize" button
   
3. Verify in Console:
   - "[Customizer] Opening iframe: https://..."
   - "[Customizer] Ready for product: ..."
   - No origin validation warnings
   - No CORS errors
```

#### Step 3: Test Design Flow
```
1. In iframe (customiser):
   - Wait for products to load
   - Select size/color
   - Try drawing or uploading image
   - Generate mockup

2. Click "Add to Cart" in customiser:
   - See success message
   - Console should show:
     "[Customizer] Adding to cart: ..."
     "[Customizer] Successfully added to cart"
   - Modal closes automatically
```

#### Step 4: Verify Cart
```
1. Check Wix cart:
   - Item appears with product name
   - Quantity matches customiser
   - Price matches (base + print)

2. Click item details:
   - Should show mockup image (mockup_url)
   - Should show design JSON (design_json)
```

### Troubleshooting Reference

| Issue | Cause | Solution |
| --- | --- | --- |
| "Product not found in Customizer-Products" | Mapping not created | Check Task 2, verify wixProductId matches |
| Iframe doesn't load | CORS error or origin mismatch | Check Network tab, verify ?origin param |
| PostMessage not received | Origin validation failed | Check Console for validation warnings |
| Button doesn't show | Element ID wrong | Check element ID is exactly "customizeButton" |
| Cart doesn't update | wix.ecom.cart call failed | Check Wix API permissions, check error message |
| Design metadata missing | Custom fields not added | Verify lineItem includes customFields array |

---

## Implementation Checklist

### Pre-Execution
- [x] Wix MCP configured at `~/.kiro/settings/mcp.json`
- [x] Site ID verified: f5e0f0d4-205d-4f66-98e3-bfcb41ae95da
- [x] Backend embed route deployed and accessible
- [x] CORS/CSP headers configured for udo-ua.com
- [x] Documentation complete

### Task 1: CMS Collection
- [ ] MCP Call: CreateCMSCollection
- [ ] Collection "Customizer-Products" created
- [ ] 3 fields defined with correct types
- [ ] Verified in Wix Editor

### Task 2: Product Mapping
- [ ] MCP Call: InsertCMSItem
- [ ] Record inserted with correct values
- [ ] Verified in CMS editor
- [ ] wixProductId: c9dcb114-625e-4ab1-a343-7d3d8923b5b2
- [ ] customiserId: f5e0f0d4-205d-4f66-98e3-bfcb41ae95da

### Task 3: Product Page
- [ ] Button element created with ID "customizeButton"
- [ ] Modal elements created (#customiserModal, #customiserContent)
- [ ] Velo code deployed
- [ ] No compilation errors
- [ ] Page published

### Task 4: Verification
- [ ] Product page loads
- [ ] Button visible and clickable
- [ ] Iframe opens on button click
- [ ] Customiser loads successfully
- [ ] Design functionality works
- [ ] Add to Cart works
- [ ] Item appears in Wix cart
- [ ] Metadata stored correctly

---

## Next Steps

### For MCP Execution
1. Use Wix MCP to execute Tasks 1-2 (CMS collection + mapping)
2. Manually add UI elements to product page (Wix Editor UI)
3. Deploy Velo code from Task 3
4. Run verification tests

### For Manual Fallback
If MCP fails, follow [WIX_INTEGRATION.md](./WIX_INTEGRATION.md) for manual setup.

### Post-Integration
1. Test on staging Wix site
2. Verify all functionality
3. Deploy to production

---

## Configuration Summary

**Site:** udo-ua.com  
**Site ID:** f5e0f0d4-205d-4f66-98e3-bfcb41ae95da  
**CMS Collection:** Customizer-Products  
**Product Page:** /products/[slug]  
**Embed URL:** https://udocraft.app/uk/embed/customize/[customiserId]?origin=[origin]  
**PostMessage Origin:** https://udocraft.app  
**Cart Fields:** mockup_url, design_json, design_note  

---

## Status

| Task | Status | Details |
| --- | --- | --- |
| 1. CMS Collection | ⏳ Pending MCP | CreateCMSCollection call needed |
| 2. Product Mapping | ⏳ Pending MCP | InsertCMSItem call needed |
| 3. Product Page | ⏳ Pending Manual | UI elements + Velo code needed |
| 4. Verification | ⏳ Pending Testing | Test after all tasks complete |

---

**Generated:** 2024-12-01  
**Next Action:** Execute MCP calls for Tasks 1-2, then complete Task 3 manually in Wix Editor

