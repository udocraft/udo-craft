import type { Meta, StoryObj } from "@storybook/react-vite";
import { Label } from "@udo/ui/components/ui/label";
import { Textarea } from "@udo/ui/components/ui/textarea";

const meta = { title: "Components/Textarea", component: Textarea, args: { id: "comment", placeholder: "Побажання до замовлення" }, render: (args) => <div className="max-w-md space-y-2"><Label htmlFor={args.id}>Коментар</Label><Textarea {...args} /></div> } satisfies Meta<typeof Textarea>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Invalid: Story = { args: { "aria-invalid": true } };
export const Disabled: Story = { args: { disabled: true } };
