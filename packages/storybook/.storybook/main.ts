import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import type { StorybookConfig } from "@storybook/react-vite";

const adminSrc = fileURLToPath(new URL("../../../apps/admin/src", import.meta.url));

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.tsx"],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y", "@storybook/addon-themes"],
  framework: "@storybook/react-vite",
  core: { disableTelemetry: true },
  viteFinal: (vite) => {
    vite.plugins = [...(vite.plugins ?? []), tailwindcss()];
    // Admin-only components import "@/lib/utils" and "@/components/ui/*".
    vite.resolve = { ...vite.resolve, alias: { ...vite.resolve?.alias, "@": adminSrc } };
    // Admin's tsconfig says jsx: preserve (Next compiles it); Vite has to compile it here.
    vite.oxc = { ...(vite.oxc || {}), jsx: { runtime: "automatic" } };
    return vite;
  },
};

export default config;
