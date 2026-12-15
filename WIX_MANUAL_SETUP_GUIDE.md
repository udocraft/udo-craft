# Wix Integration Setup - Manual Step-by-Step Guide

**For:** Site f5e0f0d4-205d-4f66-98e3-bfcb41ae95da (udo-ua.com)  
**Duration:** ~20 minutes  
**Skills Required:** Basic Wix Editor and Velo knowledge  

---

## ✅ Task 1: Create CMS Collection "Customizer-Products"

### Step 1.1: Open CMS Collections

1. Go to [Wix Editor](https://www.wix.com/my-sites)
2. Open site: **udo-ua.com** (f5e0f0d4-205d-4f66-98e3-bfcb41ae95da)
3. Click **CMS** (left sidebar)
4. Click **Collections**

### Step 1.2: Create New Collection

1. Click **+ Create Collection**
2. Name: `Customizer-Products`
3. Display Name: `Customizer Products`
4. Description: `Maps Wix products to customiser product IDs`
5. Click **Create**

### Step 1.3: Add Fields

After collection is created, add these 3 fields:

#### Field 1: wixProductId
1. Click **+ Add Field**
2. Field Name: `wixProductId`
3. Display Name: `Wix Product ID`
4. Type: **Text**
5. Required: ✅ Yes
6. Click **Add**

#### Field 2: customiserId
1. Click **+ Add Field**
2. Field Name: `customiserId`
3. Display Name: `Customiser Product ID`
4. Type: **Text**
5. Required: ✅ Yes
6. Click **Add**

#### Field 3: customiserName
1. Click **+ Add Field**
2. Field Name: `customiserName`
3. Display Name: `Customiser Name`
4. Type: **Text**
5. Required: ⬜ No
6. Click **Add**

### ✅ Verification

You should see:
```
Collection: Customizer-Products
├─ wixProductId (Text, Required)
├─ customiserId (Text, Required)
└─ customiserName (Text, Optional)
```

---

## ✅ Task 2: Add Product Mapping

### Step 2.1: Open Collection Editor

1. Click on **Customizer-Products** collection (from list)
2. Click **Edit Items** or **+ Add Item**

### Step 2.2: Add First Record

Fill in these values:

| Field | Value |
| --- | --- |
| **wixProductId** | `c9dcb114-625e-4ab1-a343-7d3d8923b5b2` |
| **customiserId** | `f5e0f0d4-205d-4f66-98e3-bfcb41ae95da` |
| **customiserName** | `Футболка Base` |

1. Click **+ Add Item**
2. Enter values exactly as above
3. Click **Save**

### ✅ Verification

You should see in collection:
```
1 item:
  wixProductId: c9dcb114-625e-4ab1-a343-7d3d8923b5b2
  customiserId: f5e0f0d4-205d-4f66-98e3-bfcb41ae95da
  customiserName: Футболка Base
```

---

## ✅ Task 3: Create Product Page Elements

### Step 3.1: Open Product Page Template

1. Click **Pages** (left sidebar)
2. Find **Product Page** (usually template page)
3. Or navigate to any product page
4. Click **Edit** to open in editor

### Step 3.2: Add Customize Button

1. Click **+ Add** (top menu) or use Element panel
2. Search for **Button**
3. Click to add button
4. Click on button to select it
5. Right-click → **Inspector** (or look for ID in Properties panel)
6. Set ID: `customizeButton`
7. Set Label/Text: `Customize`
8. Position it next to or below the "Buy Now" button
9. Style it to match your store theme (optional)

### Step 3.3: Add Modal for Iframe

1. Click **+ Add** element
2. Search for **Box** or **Container**
3. Click to add container
4. Set ID: `customiserModal`
5. Style:
   - Display: Hidden (by default)
   - Width: 100%
   - Height: 100%
   - Position: Fixed (overlays page)
   - Z-index: 9999
   - Background: Black with 80% opacity

6. Inside this container, add another **Box**:
   - Set ID: `customiserContent`
   - Width: 100%
   - Height: 100%

Your structure should be:
```
customiserModal (outer container, hidden)
└─ customiserContent (inner content, will hold iframe)
```

### Step 3.4: Add Velo Code

1. Click **Code** button (top right of editor)
2. Find the page code file (usually `page.js` or similar)
3. Click to open it
4. Clear existing code (or add to onReady)
5. Paste this code:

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

6. Click **Save** (Ctrl+S or Cmd+S)
7. Wait for compilation to complete (check for errors)

### ✅ Verification

After saving code, you should see:
- No red error indicators
- Console ready
- Button responds to clicks

---

## ✅ Task 4: Test the Integration

### Step 4.1: Publish Your Changes

1. Click **Publish** button (top right)
2. Wait for site to publish
3. Once published, you'll get a notification

### Step 4.2: Test on Live Site

1. Open in new tab: `https://udo-ua.com/products/футболка-базова`
2. Find the **"Customize"** button
3. Click the button

### Step 4.3: Verify Iframe Opens

1. You should see a modal overlay appear
2. Inside should be an iframe from `udocraft.app`
3. The iframe should show the product customiser
4. Open **DevTools** (F12) → **Console** tab
5. You should see messages like:
   ```
   [Customizer] Opening iframe: https://udocraft.app/...
   [Customizer] Ready for product: ...
   ```

### Step 4.4: Test Design Flow

1. In the customiser iframe:
   - Wait for products to load (should see "Футболка Base")
   - Select size/color
   - Try drawing or uploading image
   - Generate mockup

2. Click **"Add to Cart"** button in customiser:
   - You should see a success message
   - Modal should close
   - Console should show:
     ```
     [Customizer] Adding to cart: ...
     [Customizer] Successfully added to cart
     ```

### Step 4.5: Check Wix Cart

1. Open Wix cart (top of page)
2. Item should be added:
   - Product name: "Футболка Base"
   - Quantity: matches what you selected
   - Price: shown correctly

3. Click on item details:
   - Should show mockup image preview
   - Should show design metadata

### ✅ All Success?

If you got here and everything worked:
- ✅ CMS collection created
- ✅ Product mapping added
- ✅ Product page updated
- ✅ Integration verified

**You're done! 🎉**

---

## ❌ Troubleshooting

### "Customize button not visible"
- Check: Is the button ID exactly `customizeButton`?
- Check: Did you save the page changes and publish?
- Try: Refresh page (Ctrl+R or Cmd+R)

### "Iframe doesn't load"
1. Open DevTools → **Network** tab
2. Click Customize button
3. Look for requests to `udocraft.app`
4. Check response status (should be 200, not 403)
5. Check **Console** for CORS errors

**Common CORS error:**
```
Access to XMLHttpRequest blocked by CORS policy
```
→ This should NOT happen (backend already configured)
→ If it does: check that origin parameter is correct

### "PostMessage not received"
1. Open DevTools → **Console**
2. Click Customize button
3. Look for warning:
   ```
   [Customizer] Message from untrusted origin: ...
   ```
4. The origin in the message should be `https://udocraft.app`
5. If different: origin validation is too strict

### "Add to Cart doesn't work"
1. Check DevTools → **Console** for errors
2. Look for messages like:
   ```
   [Customizer] Failed to add to cart: ...
   ```
3. Common cause: wix.ecom.cart API call failed
4. Check: Does your Wix account have Store permissions?

### "Item doesn't appear in cart"
1. Check cart after clicking "Add to Cart"
2. If nothing appears: check console error
3. Try refreshing page
4. Check: Is Wix site published?

---

## 📋 Checklist

After completing all steps:

- [ ] Task 1: CMS collection "Customizer-Products" created with 3 fields
- [ ] Task 2: Product mapping added (wixProductId → customiserId)
- [ ] Task 3: Product page has "Customize" button
- [ ] Task 3: Modal elements added (#customiserModal, #customiserContent)
- [ ] Task 3: Velo code deployed (no errors)
- [ ] Task 4: Page published
- [ ] Task 4: Clicking button opens iframe
- [ ] Task 4: Iframe shows customiser
- [ ] Task 4: Customiser loads products
- [ ] Task 4: Can design and add to cart
- [ ] Task 4: Item appears in Wix cart
- [ ] Task 4: Mockup image visible
- [ ] Task 4: No console errors

**All checked? You're done!** 🎊

---

## Next Steps

1. Add more products to Customizer-Products collection (repeat Task 2)
2. Test on other products
3. Deploy to production
4. Monitor for errors

---

**Need help?** See [WIX_INTEGRATION.md](./WIX_INTEGRATION.md) for detailed troubleshooting.

