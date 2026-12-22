import type { Meta, StoryObj } from "@storybook/react-vite";
import { Badge } from "@udo/ui/components/ui/badge";

const meta = { title: "Components/Badge", component: Badge, args: { children: "Новий" } } satisfies Meta<typeof Badge>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
export const Variants: Story = {
  render: () => <div className="flex flex-wrap gap-2">{(["default", "secondary", "outline", "ghost", "success", "warning", "info", "destructive"] as const).map((v) => <Badge key={v} variant={v}>{v}</Badge>)}</div>,
};
