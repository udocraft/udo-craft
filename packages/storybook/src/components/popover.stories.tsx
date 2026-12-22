import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@udo/ui/components/ui/button";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@udo/ui/components/ui/popover";

const meta = { title: "Components/Popover", component: Popover } satisfies Meta<typeof Popover>;
export default meta;
type Story = StoryObj<typeof meta>;
const body = <><PopoverTrigger render={<Button variant="outline" />}>Доставка</PopoverTrigger><PopoverContent><PopoverHeader><PopoverTitle>Нова пошта</PopoverTitle><PopoverDescription>1–3 дні після виготовлення.</PopoverDescription></PopoverHeader></PopoverContent></>;
export const Default: Story = { render: () => <Popover>{body}</Popover> };
export const Open: Story = { tags: ["!autodocs"], render: () => <Popover defaultOpen>{body}</Popover> };
