import type { Meta, StoryObj } from "@storybook/react-vite";
import { Switch } from "@udo/ui/components/ui/switch";

const meta = { title: "Components/Switch", component: Switch, args: { "aria-label": "Сповіщення" } } satisfies Meta<typeof Switch>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Off: Story = {};
export const On: Story = { args: { defaultChecked: true } };
export const Disabled: Story = { args: { disabled: true, defaultChecked: true } };
