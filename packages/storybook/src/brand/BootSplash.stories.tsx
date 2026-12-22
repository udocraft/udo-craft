import type { Meta, StoryObj } from "@storybook/react-vite";
import { BootSplash } from "@udo/ui/components/BootSplash";

const meta = { title: "Brand/BootSplash", component: BootSplash, tags: ["!autodocs"], render: (args) => <><p className="text-sm">The splash covers the page on a full load, then fades. Reload the story to see it again.</p><BootSplash {...args} /></> } satisfies Meta<typeof BootSplash>;
export default meta;
export const Default: StoryObj<typeof meta> = {};
