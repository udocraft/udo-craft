# Wix Integration Setup Tasks

## Task: Setup Wix Customizer Integration

Setup the entire Wix store integration automatically using the Wix MCP.

### Steps

1. **Create CMS Collection**
   - Collection name: `Customizer-Products`
   - Fields:
     - `wixProductId` (text, required)
     - `customiserId` (text, required)
     - `customiserName` (text, optional)

2. **Add Product Mapping**
   - Wix Product ID: `c9dcb114-625e-4ab1-a343-7d3d8923b5b2`
   - Customiser ID: `f5e0f0d4-205d-4f66-98e3-bfcb41ae95da`
   - Name: "Футболка Base"

3. **Add Customize Button**
   - Page: `/products/[slug]`
   - Element ID: `customizeButton`
   - Label: "Customize"
   - On click: Opens iframe at `https://udocraft.app/uk/embed/customize/[customiserId]?origin=[origin]`

4. **Deploy Event Listener**
   - Listen for PostMessage from iframe
   - On `add-to-cart`: Add to Wix cart with design metadata
   - Validate `event.origin === 'https://udocraft.app'`

5. **Test**
   - Click Customize button
   - Verify iframe loads
   - Design and add to cart
   - Verify cart updates

### Expected Outcome

✅ Users can customize products directly on the Wix product page
✅ Designs are sent securely to Wix cart
✅ No CORS errors in Network tab
✅ Full end-to-end integration working

### Success Criteria

- CMS collection exists and has at least 1 product mapping
- Customize button appears on product page
- Clicking it opens iframe
- PostMessage received successfully
- Item added to Wix cart

---

## Automation

To automate this, use the Wix MCP:

```
wix-mcp-remote.CreateCMSCollection
wix-mcp-remote.InsertCMSItem  
wix-mcp-remote.ModifyPage
wix-mcp-remote.DeployVeloCode
wix-mcp-remote.VerifyIntegration
```

See WIX_MCP_SETUP.md for details.
