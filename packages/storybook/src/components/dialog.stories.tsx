import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@udo/ui/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@udo/ui/components/ui/dialog";
import { DialogContent as AdminDialogContent } from "@/components/ui/dialog";

function Example({ admin, open }: { admin: boolean; open?: boolean }) {
  const Content = admin ? AdminDialogContent : DialogContent;
  return (
    <Dialog defaultOpen={open}>
      <DialogTrigger render={<Button variant="outline" />}>Відкрити</DialogTrigger>
      <Content>
        <DialogHeader><DialogTitle>Зберегти дизайн?</DialogTitle><DialogDescription>Ви зможете повернутися до нього в кабінеті.</DialogDescription></DialogHeader>
        <DialogFooter><Button variant="outline">Скасувати</Button><Button>Зберегти</Button></DialogFooter>
      </Content>
    </Dialog>
  );
}
const meta = { title: "Components/Dialog", component: Dialog, parameters: { docs: { description: { component: "Admin dialogs default to `lg`, client dialogs to `sm`." } } } } satisfies Meta<typeof Dialog>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { render: (_a, { globals }) => <Example admin={globals.theme === "Admin"} /> };
export const Open: Story = { tags: ["!autodocs"], render: (_a, { globals }) => <Example open admin={globals.theme === "Admin"} /> };
