import type { Meta, StoryObj } from "@storybook/react-vite";
import { BrandLogo, BrandLogoFull } from "@udo/ui/components/brand-logo";

const meta = { title: "Brand/BrandLogo", component: BrandLogo } satisfies Meta<typeof BrandLogo>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Compact: Story = { args: { compact: true } };
export const Full: Story = { render: () => <BrandLogoFull className="w-64" /> };
