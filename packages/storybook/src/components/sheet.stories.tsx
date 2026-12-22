import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@udo/ui/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@udo/ui/components/ui/sheet";

const meta = { title: "Components/Sheet", component: Sheet } satisfies Meta<typeof Sheet>;
export default meta;
type Story = StoryObj<typeof meta>;
const body = <><SheetTrigger render={<Button variant="outline" />}>Кошик</SheetTrigger><SheetContent><SheetHeader><SheetTitle>Кошик</SheetTitle><SheetDescription>2 товари</SheetDescription></SheetHeader><SheetFooter><Button>Оформити замовлення</Button></SheetFooter></SheetContent></>;
export const Default: Story = { render: () => <Sheet>{body}</Sheet> };
export const Open: Story = { tags: ["!autodocs"], render: () => <Sheet defaultOpen>{body}</Sheet> };
