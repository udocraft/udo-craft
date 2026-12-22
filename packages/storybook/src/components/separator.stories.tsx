import type { Meta, StoryObj } from "@storybook/react-vite";
import { Separator } from "@udo/ui/components/ui/separator";

const meta = { title: "Components/Separator", component: Separator } satisfies Meta<typeof Separator>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Horizontal: Story = { render: () => <div className="max-w-sm space-y-3 text-sm"><p>Товари</p><Separator /><p>Доставка</p></div> };
export const Vertical: Story = { render: () => <div className="flex h-6 items-center gap-3 text-sm"><span>UA</span><Separator orientation="vertical" /><span>EN</span></div> };
