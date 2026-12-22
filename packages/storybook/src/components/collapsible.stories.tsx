import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@udo/ui/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@udo/ui/components/ui/collapsible";

const meta = { title: "Components/Collapsible", component: Collapsible } satisfies Meta<typeof Collapsible>;
export default meta;
type Story = StoryObj<typeof meta>;
const body = <><CollapsibleTrigger render={<Button variant="outline" />}>Деталі</CollapsibleTrigger><CollapsibleContent className="pt-3 text-sm">Бавовна 100%, 180 г/м².</CollapsibleContent></>;
export const Closed: Story = { render: () => <Collapsible>{body}</Collapsible> };
export const Open: Story = { render: () => <Collapsible defaultOpen>{body}</Collapsible> };
