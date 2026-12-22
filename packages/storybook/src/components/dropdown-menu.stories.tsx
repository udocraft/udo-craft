import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@udo/ui/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@udo/ui/components/ui/dropdown-menu";

const meta = { title: "Components/DropdownMenu", component: DropdownMenu } satisfies Meta<typeof DropdownMenu>;
export default meta;
type Story = StoryObj<typeof meta>;
const body = <><DropdownMenuTrigger asChild><Button variant="outline">Дії</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuLabel>Замовлення</DropdownMenuLabel><DropdownMenuItem>Відкрити</DropdownMenuItem><DropdownMenuItem>Дублювати</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem variant="destructive">Видалити</DropdownMenuItem></DropdownMenuContent></>;
export const Default: Story = { render: () => <DropdownMenu>{body}</DropdownMenu> };
export const Open: Story = { tags: ["!autodocs"], render: () => <DropdownMenu defaultOpen>{body}</DropdownMenu> };
