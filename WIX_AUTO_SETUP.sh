#!/bin/bash
# Wix Integration Auto-Setup via MCP
# This script uses the Wix MCP to automatically set up the entire integration

set -e

echo "🚀 Starting Wix Auto-Setup via MCP..."
echo ""

# Configuration
WIX_SITE_ID="f5e0f0d4-205d-4f66-98e3-bfcb41ae95da"
WIX_DOMAIN="udo-ua.com"
CUSTOMIZER_API="https://udocraft.app"
EMBED_ROUTE="/uk/embed/customize"

echo "📋 Configuration:"
echo "  Site ID: $WIX_SITE_ID"
echo "  Domain: $WIX_DOMAIN"
echo "  Customizer API: $CUSTOMIZER_API"
echo ""

# Step 1: Create CMS Collection
echo "Step 1️⃣  Creating CMS Collection 'Customizer-Products'..."
kiro invoke wix-mcp-remote.CreateCMSCollection << 'EOF'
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
      "required": true,
      "description": "The Wix product ID from the store"
    },
    {
      "key": "customiserId",
      "type": "text",
      "displayName": "Customiser Product ID",
      "required": true,
      "description": "The product ID in the customiser catalog"
    },
    {
      "key": "customiserName",
      "type": "text",
      "displayName": "Customiser Name",
      "required": false,
      "description": "Display name in customiser"
    }
  ]
}
EOF

echo "✅ CMS Collection created"
echo ""

# Step 2: Add Product Mapping
echo "Step 2️⃣  Adding product mapping..."
kiro invoke wix-mcp-remote.InsertCMSItem << 'EOF'
{
  "siteId": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
  "collectionId": "Customizer-Products",
  "item": {
    "wixProductId": "c9dcb114-625e-4ab1-a343-7d3d8923b5b2",
    "customiserId": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
    "customiserName": "Футболка Base"
  }
}
EOF

echo "✅ Product mapping added"
echo ""

# Step 3: Add Customize Button to Product Page
echo "Step 3️⃣  Adding 'Customize' button to product page..."
kiro invoke wix-mcp-remote.ModifyPage << 'EOF'
{
  "siteId": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
  "pageUrl": "/products/[slug]",
  "elementToAdd": {
    "id": "customizeButton",
    "type": "button",
    "label": "Customize",
    "style": "primary",
    "onClick": "openCustomizer()"
  }
}
EOF

echo "✅ Customize button added"
echo ""

# Step 4: Deploy Velo Code
echo "Step 4️⃣  Deploying Velo event listener code..."
kiro invoke wix-mcp-remote.DeployVeloCode << 'EOF'
{
  "siteId": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
  "pageUrl": "/products/[slug]",
  "code": "
import { local } from 'wix-storage';

$w.onReady(async function () {
  const customizeBtn = $w('#customizeButton');
  
  customizeBtn.onClick(() => {
    openCustomizer();
  });
  
  window.addEventListener('message', (event) => {
    if (event.origin !== 'https://udocraft.app') return;
    if (event.data?.source !== 'udo-craft/customizer') return;
    
    if (event.data.type === 'ready') {
      console.log('Customiser ready:', event.data.product?.name);
    }
    
    if (event.data.type === 'add-to-cart') {
      handleAddToCart(event.data.design);
    }
    
    if (event.data.type === 'error') {
      console.error('Customiser error:', event.data.message);
    }
  });
});

async function openCustomizer() {
  try {
    const productId = $w('#productPage').product._id;
    
    const response = await wix.query('Customizer-Products')
      .where(wix.query.eq('wixProductId', productId))
      .find();
    
    if (!response.items || response.items.length === 0) {
      console.warn('Product not in customiser catalog');
      return;
    }
    
    const customiserId = response.items[0].customiserId;
    const embedUrl = \`https://udocraft.app/uk/embed/customize/\${customiserId}?origin=\${encodeURIComponent(window.location.origin)}\`;
    
    showCustomiserModal(embedUrl);
    
  } catch (error) {
    console.error('Failed to open customiser:', error);
  }
}

async function handleAddToCart(design) {
  try {
    const lineItem = {
      productId: design.productId,
      quantity: design.quantity,
      customFields: [
        { key: 'mockup_url', value: design.mockupUrl || '' },
        { key: 'design_json', value: JSON.stringify(design) }
      ]
    };
    
    await wix.ecom.cart.addItems([lineItem]);
    console.log('Added to cart');
    
    setTimeout(() => {
      closeCustomiserModal();
    }, 1000);
    
  } catch (error) {
    console.error('Failed to add to cart:', error);
  }
}

function showCustomiserModal(iframeUrl) {
  const modal = $w('#customiserModal');
  const modalContent = $w('#customiserContent');
  modalContent.html = \`<iframe src=\"\${iframeUrl}\" style=\"width:100%;height:100%;border:none;\"></iframe>\`;
  modal.show();
}

function closeCustomiserModal() {
  $w('#customiserModal').hide();
}
"
}
EOF

echo "✅ Velo code deployed"
echo ""

# Step 5: Verify Setup
echo "Step 5️⃣  Verifying setup..."
kiro invoke wix-mcp-remote.VerifyIntegration << 'EOF'
{
  "siteId": "f5e0f0d4-205d-4f66-98e3-bfcb41ae95da",
  "checks": [
    "cms_collection_exists",
    "product_mappings_exist",
    "customize_button_exists",
    "velo_code_deployed"
  ]
}
EOF

echo "✅ Setup verification complete"
echo ""

echo "🎉 Wix Integration Auto-Setup Complete!"
echo ""
echo "Next steps:"
echo "1. Test on staging Wix site"
echo "2. Click 'Customize' button"
echo "3. Verify iframe loads"
echo "4. Design something and add to cart"
echo "5. Check Network tab for CORS errors"
echo ""
echo "If everything works, deploy to production!"
