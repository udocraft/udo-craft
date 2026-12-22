import type { Meta, StoryObj } from "@storybook/react-vite";
import { ScrollArea } from "@udo/ui/components/ui/scroll-area";

const meta = { title: "Components/ScrollArea", component: ScrollArea } satisfies Meta<typeof ScrollArea>;
export default meta;
export const Default: StoryObj<typeof meta> = { render: () => <ScrollArea className="h-48 w-64 rounded-lg border p-4"><ul className="space-y-3 text-sm">{Array.from({ length: 20 }, (_, i) => <li key={i}>Колір {i + 1}</li>)}</ul></ScrollArea> };
