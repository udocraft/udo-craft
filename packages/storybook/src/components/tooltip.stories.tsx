import type { Meta, StoryObj } from "@storybook/react-vite";
import { Info } from "lucide-react";
import { Button } from "@udo/ui/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@udo/ui/components/ui/tooltip";

const meta = { title: "Components/Tooltip", component: Tooltip } satisfies Meta<typeof Tooltip>;
export default meta;
type Story = StoryObj<typeof meta>;
const body = <><TooltipTrigger render={<Button size="icon" variant="ghost" aria-label="Про ціну" />}><Info /></TooltipTrigger><TooltipContent side="bottom">Ціна з урахуванням знижки</TooltipContent></>;
export const Default: Story = { render: () => <TooltipProvider><Tooltip>{body}</Tooltip></TooltipProvider> };
export const Open: Story = { tags: ["!autodocs"], render: () => <TooltipProvider><Tooltip defaultOpen>{body}</Tooltip></TooltipProvider> };
