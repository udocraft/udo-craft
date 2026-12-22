import type { Preview } from "@storybook/react-vite";
import { withThemeByDataAttribute } from "@storybook/addon-themes";
import "./preview.css";

const preview: Preview = {
  tags: ["autodocs"],
  // Sets <html data-app="client|admin">, the attribute the admin app itself uses.
  decorators: [
    withThemeByDataAttribute({
      themes: { Client: "client", Admin: "admin" },
      defaultTheme: "Client",
      attributeName: "data-app",
    }),
  ],
  parameters: {
    layout: "padded",
    controls: { expanded: true },
    a11y: { test: "error" },
    options: { storySort: { order: ["Foundations", "Components", "Layout", "Brand", "Admin"] } },
  },
};

export default preview;
