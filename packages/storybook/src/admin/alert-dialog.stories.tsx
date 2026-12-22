import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

const meta = { title: "Admin/AlertDialog", component: AlertDialog, globals: { theme: "Admin" } } satisfies Meta<typeof AlertDialog>;
export default meta;
type Story = StoryObj<typeof meta>;
const body = <><AlertDialogTrigger asChild><Button variant="destructive">Видалити</Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Видалити замовлення № 1024?</AlertDialogTitle><AlertDialogDescription>Відновити його буде неможливо.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Скасувати</AlertDialogCancel><AlertDialogAction variant="destructive">Видалити</AlertDialogAction></AlertDialogFooter></AlertDialogContent></>;
export const Default: Story = { render: () => <AlertDialog>{body}</AlertDialog> };
export const Open: Story = { tags: ["!autodocs"], render: () => <AlertDialog defaultOpen>{body}</AlertDialog> };
