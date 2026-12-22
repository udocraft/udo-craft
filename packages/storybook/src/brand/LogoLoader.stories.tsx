import type { Meta, StoryObj } from "@storybook/react-vite";
import { LogoLoader } from "@udo/ui/components/LogoLoader";

const meta = { title: "Brand/LogoLoader", component: LogoLoader, args: { variant: "block" } } satisfies Meta<typeof LogoLoader>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Block: Story = {};
export const Inline: Story = { args: { variant: "inline" } };
