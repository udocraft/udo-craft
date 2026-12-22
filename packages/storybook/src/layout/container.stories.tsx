import type { Meta, StoryObj } from "@storybook/react-vite";
import { Container } from "@udo/ui/components/ui/container";

const meta = { title: "Layout/Container", component: Container, parameters: { layout: "fullscreen" }, args: { children: <div className="rounded-lg border bg-card p-6 text-sm">Вміст</div> } } satisfies Meta<typeof Container>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Prose: Story = { args: { width: "prose" } };
