import type { Meta, StoryObj } from "@storybook/react-vite";
import { StatusIndicator } from "@/components/ui/status-indicator";

const meta = { title: "Admin/StatusIndicator", component: StatusIndicator, globals: { theme: "Admin" } } satisfies Meta<typeof StatusIndicator>;
export default meta;
export const All: StoryObj<typeof meta> = { render: () => <div className="flex flex-wrap gap-4">{(["ok", "warning", "error", "info"] as const).map((s) => <StatusIndicator key={s} status={s} />)}</div> };
