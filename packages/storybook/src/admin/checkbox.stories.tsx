import type { Meta, StoryObj } from "@storybook/react-vite";
import { Checkbox } from "@/components/ui/checkbox";

const meta = { title: "Admin/Checkbox", component: Checkbox, globals: { theme: "Admin" }, args: { "aria-label": "Обрати рядок" } } satisfies Meta<typeof Checkbox>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Unchecked: Story = {};
export const Checked: Story = { args: { defaultChecked: true } };
export const Partial: Story = { args: { indeterminate: true } };
export const Disabled: Story = { args: { disabled: true } };
