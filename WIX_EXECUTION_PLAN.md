# Wix Integration Setup - MCP Execution Plan

## Overview

This document provides the exact MCP API calls and manual steps required to execute all 4 Wix integration tasks.

**Total Time:** ~20-25 minutes  
**Complexity:** Low  
**Risk:** Low

---

## Task 1: Create CMS Collection "Customizer-Products"

### MCP Call Details

**Service:** `wix-mcp-remote`  
**Tool:** `CreateCMSCollection`  
**Site ID:** `f5e0f0d4-205d-4f66-98e3-bfcb41ae95da`

### Request Body

```json
{
  "siteId": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
  "collection": {
    "displayName": "Customizer-Products",
    "description": "Maps Wix products to customiser product IDs",
    "fields": [
      {
        "key": "wixProductId",
        "type": "text",
        "displayName": "Wix Product ID",
        "required": true,
        "description": "ID of the Wix product"
      },
      {
        "key": "customiserId",
        "type": "text",
        "displayName": "Customiser Product ID",
        "required": true,
        "description": "ID or slug of the product in udocraft customiser"
      },
      {
        "key": "customiserName",
        "type": "text",
        "displayName": "Customiser Name",
        "required": false,
        "description": "Display name in customiser (Ukrainian)"
      }
    ]
  }
}
```

### Expected Response

```json
{
  "collectionId": "customizer-products",
  "displayName": "Customizer-Products",
  "status": "created",
  "fieldsCount": 3
}
```

### Manual Alternative (If MCP fails)

1. Go to **https://udo-ua.com** (Wix Editor)
2. Click **Content** → **CMS Collections**
3. Click **+ New Collection**
4. Name: `Customizer-Products`
5. Add fields:
   - `wixProductId` (Text, Required)
   - `customiserId` (Text, Required)
   - `customiserName` (Text, Optional)
6. Click **Create**

---

## Task 2: Add Product Mapping to Collection

### MCP Call Details

**Service:** `wix-mcp-remote`  
**Tool:** `InsertCMSItem`  
**Site ID:** `f5e0f0d4-205d-4f66-98e3-bfcb41ae95da`

### Request Body

```json
{
  "siteId": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
  "collectionId": "customizer-products",
  "item": {
    "wixProductId": "c9dcb114-625e-4ab1-a343-7d3d8923b5b2",
    "customiserId": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
    "customiserName": "Футболка Base"
  }
}
```

### Expected Response

```json
{
  "itemId": "coll-item-123456",
  "collectionId": "customizer-products",
  "data": {
    "wixProductId": "c9dcb114-625e-4ab1-a343-7d3d8923b5b2",
    "customiserId": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
    "customiserName": "Футголка Base"
  },
  "status": "published"
}
```

### Manual Alternative (If MCP fails)

1. Go to **https://udo-ua.com** (Wix Editor)
2. Click **Content** → **CMS Collections** → **Customizer-Products**
3. Click **+ Add Item**
4. Fill in:
   - **Wix Product ID:** `c9dcb114-625e-4ab1-a343-7d3d8923b5b2`
   - **Customiser Product ID:** `f5e0f0d4-205d-4f66-98e3-bfcb41ae95da`
   - **Customiser Name:** `Футголка Base`
5. Click **Publish**

---

## Task 3: Create/Update Product Page with Customize Button & Velo Code

### Part A: Add Button to Product Page

**Location:** Wix Editor > Products Page (`/products/[slug]`)

**Steps:**

1. Go to **https://udo-ua.com** (Wix Editor)
2. Click **Pages** → **Products**
3. Click on the product page template
4. Find the product title/description area
5. Click **+ Add** → **Button**
6. Set button properties:
   - **ID:** `customizeButton`
   - **Label:** `Customize`
   - **Style:** Add styling as needed (e.g., blue background, white text)
7. Click **Save**

### Part B: Add Modal Container (For iframe)

**Steps:**

1. In the same page, click **+ Add** → **Modal**
2. Set modal properties:
   - **ID:** `customiserModal`
   - **Title:** "Design Your Product"
3. Inside modal, add a **Text** element:
   - **ID:** `customiserContent`
   - **Content:** "Loading customiser..."
4. Click **Save**

### Part C: Add Velo Event Handler Code

**Steps:**

1. In Wix Editor, click **Code** (top right)
2. Click **Page Code** for `/products/[slug]`
3. Clear existing content (or add to it)
4. Paste the Velo code below:

```typescript
import { local } from 'wix-storage';
import wix from 'wix-api';

$w.onReady(async function () {
  const customizeBtn = $w('#customizeButton');
  
  if (!customizeBtn) {
    console.warn('Customize button not found on page');
    return;
  }
  
  // Handle button click
  customizeBtn.onClick(() => {
    openCustomizer();
  });
  
  // Listen for messages from customiser iframe
  window.addEventListener('message', (event) => {
    // Always validate origin first - CRITICAL SECURITY CHECK
    if (event.origin !== 'https://udocraft.app') {
      console.warn('Message from untrusted origin:', event.origin);
      return;
    }
    
    // Validate source field
    if (event.data?.source !== 'udo-craft/customizer') {
      console.warn('Invalid message source:', event.data?.source);
      return;
    }
    
    console.log('Customiser message received:', event.data.type);
    
    // Handle different message types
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
    console.log('Opening customizer...');
    
    // Get current product ID from page
    const productId = $w('#productPage').product._id;
    console.log('Product ID:', productId);
    
    // Query CMS collection to find customiser product ID
    const response = await wix.query('customizer-products')
      .where(wix.query.eq('wixProductId', productId))
      .find();
    
    if (!response.items || response.items.length === 0) {
      console.warn('Product not found in customiser catalog');
      showNotification('This product cannot be customised yet', 'warning');
      return;
    }
    
    const customiserItem = response.items[0];
    const customiserId = customiserItem.customiserId;
    
    console.log('Found customiser ID:', customiserId);
    
    // Build embed URL with security parameters
    const embedUrl = `https://udocraft.app/uk/embed/customize/${customiserId}?origin=${encodeURIComponent(window.location.origin)}`;
    
    console.log('Embed URL:', embedUrl);
    
    // Show modal with iframe
    showCustomiserModal(embedUrl);
    
  } catch (error) {
    console.error('Failed to open customiser:', error);
    showNotification('Failed to load customiser', 'error');
  }
}

async function handleAddToCart(design) {
  try {
    console.log('Handling add to cart:', design);
    
    // Prepare cart item
    const lineItem = {
      productId: design.productId,
      quantity: design.quantity || 1,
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
    const result = await wix.ecom.cart.addItems([lineItem]);
    
    console.log('Added to cart successfully:', result);
    showNotification(`Added ${design.quantity || 1} × ${design.productName} to cart`, 'success');
    
    // Close modal after a short delay
    setTimeout(() => {
      closeCustomiserModal();
    }, 1000);
    
  } catch (error) {
    console.error('Failed to add to cart:', error);
    showNotification('Failed to add to cart: ' + error.message, 'error');
  }
}

function showNotification(message, type = 'success') {
  // Use Wix notification API
  wix.notify.notify(message, {
    actionText: 'Got it',
    type: type, // 'success', 'error', 'warning', 'information'
    timeout: 3000
  });
}

function showCustomiserModal(iframeUrl) {
  try {
    console.log('Showing modal with iframe');
    
    const modal = $w('#customiserModal');
    const content = $w('#customiserContent');
    
    if (!modal || !content) {
      console.error('Modal elements not found');
      showNotification('Error loading customiser UI', 'error');
      return;
    }
    
    // Set iframe HTML
    content.html = `<iframe src="${iframeUrl}" style="width:100%;height:100%;border:none;border-radius:8px;"></iframe>`;
    
    // Show modal
    modal.show();
    
  } catch (error) {
    console.error('Failed to show modal:', error);
    showNotification('Failed to load customiser', 'error');
  }
}

function closeCustomiserModal() {
  try {
    const modal = $w('#customiserModal');
    if (modal) {
      modal.hide();
    }
  } catch (error) {
    console.error('Failed to close modal:', error);
  }
}
```

5. Click **Save** and **Publish**

---

## Task 4: Verify Setup Completed Successfully

### Step 1: Verify CMS Collection

```
✓ Check: https://udo-ua.com (Editor) → Content → CMS Collections
✓ Verify: "Customizer-Products" collection exists
✓ Verify: 3 fields exist (wixProductId, customiserId, customiserName)
✓ Verify: 1 product mapping exists
```

### Step 2: Verify Product Page Button

```
✓ Check: https://udo-ua.com/products/футболка-базова (live site)
✓ Verify: "Customize" button appears on page
✓ Verify: Button has ID "customizeButton"
```

### Step 3: Test Button Click

```
✓ Click "Customize" button
✓ Verify: Modal appears
✓ Verify: Iframe starts loading
✓ Open Browser Console (F12)
✓ Verify: No errors in console
✓ Verify: "Opening customizer..." logs appear
```

### Step 4: Test Iframe Load

```
✓ Wait for iframe to load (5-10 seconds)
✓ Verify: Customiser UI appears in iframe
✓ Verify: No CORS errors in Network tab
✓ Verify: No CSP violations in Console
```

### Step 5: Test Add to Cart

```
✓ Design something in customiser
✓ Click "Add to Cart" in customiser
✓ Verify: Modal closes after ~1 second
✓ Verify: "Added to cart" notification appears
✓ Verify: "Handling add to cart" logs appear
✓ Check cart: Item should appear with mockup image
```

### Step 6: Check Browser Console

```
✓ No CORS errors
✓ No "untrusted origin" warnings
✓ No "Invalid message source" warnings
✓ All logs should be informational only
```

### Expected Success Indicators

| Check | Expected Result |
| --- | --- |
| CMS collection exists | ✓ "Customizer-Products" visible in Editor |
| Product mapping exists | ✓ 1 item in collection with correct data |
| Button appears | ✓ "Customize" button visible on product page |
| Button is clickable | ✓ Click opens modal without errors |
| Modal shows iframe | ✓ Customiser loads and renders |
| Design works | ✓ Can customize product in iframe |
| Add to cart works | ✓ Item added to Wix cart with metadata |
| Cart updates | ✓ Mockup image visible in cart |
| No errors | ✓ Browser console is clean (no errors) |

---

## Execution Steps Summary

| Task | Steps | Time |
| --- | --- | --- |
| **1. Create Collection** | 1 MCP call OR 6 manual steps | 2 min |
| **2. Add Product Mapping** | 1 MCP call OR 5 manual steps | 1 min |
| **3. Product Page Setup** | 3 parts (button + modal + code) | 10 min |
| **4. Verification** | 6 test steps | 5 min |
| **TOTAL** | - | **~20 min** |

---

## If You Get Stuck

### MCP Calls Don't Work

→ Use Manual Alternative steps in each task section

### Button Not Appearing

→ Check: Button ID is `customizeButton` and it's on the product page template

### Iframe Doesn't Load

→ Check: 
1. CMS collection has the product mapping
2. Origin parameter is correct
3. Network tab shows no 403/404 errors

### PostMessage Errors

→ Check:
1. Origin validation in Velo code (should be `https://udocraft.app`)
2. Backend is running (check `/uk/embed/customize/[productId]`)
3. CORS headers are correct

### Cart Not Updating

→ Check:
1. Wix cart API call is correct
2. No errors in Velo console
3. Item actually appears in cart (sometimes takes a moment)

---

## Next Steps

1. **Execute Tasks 1-2:** Use MCP or manual steps
2. **Execute Task 3:** Add button, modal, and Velo code
3. **Execute Task 4:** Test all functionality
4. **Report Results:** Document success/failure for each task
5. **Deploy:** When ready, publish all changes to live Wix site

**Estimated Total Time:** 20-25 minutes

---

## Reference Values

| Item | Value |
| --- | --- |
| **Site ID** | `f5e0f0d4-205d-4f66-98e3-bfcb41ae95da` |
| **Site URL** | `https://udo-ua.com` |
| **Collection Name** | `Customizer-Products` |
| **Wix Product ID** | `c9dcb114-625e-4ab1-a343-7d3d8923b5b2` |
| **Customiser ID** | `f5e0f0d4-205d-4f66-98e3-bfcb41ae95da` |
| **Product Name** | `Футболка Base` |
| **Embed URL** | `https://udocraft.app/uk/embed/customize/[customiserId]` |
| **Button ID** | `customizeButton` |
| **Modal ID** | `customiserModal` |
| **Content ID** | `customiserContent` |

