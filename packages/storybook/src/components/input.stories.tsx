import type { Meta, StoryObj } from "@storybook/react-vite";
import { Input } from "@udo/ui/components/ui/input";
import { Label } from "@udo/ui/components/ui/label";

const meta = {
  title: "Components/Input",
  component: Input,
  args: { id: "field", placeholder: "you@company.com", type: "email" },
  render: (args) => <div className="max-w-sm space-y-2"><Label htmlFor={args.id}>Email</Label><Input {...args} /></div>,
} satisfies Meta<typeof Input>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Filled: Story = { args: { defaultValue: "team@company.com" } };
export const Disabled: Story = { args: { disabled: true } };
export const Invalid: Story = {
  args: { defaultValue: "team@", "aria-invalid": true, "aria-describedby": "field-error" },
  render: (args) => (
    <div className="max-w-sm space-y-2">
      <Label htmlFor={args.id}>Email</Label>
      <Input {...args} />
      <p id="field-error" className="text-sm text-destructive">Введіть повну адресу, наприклад you@company.com</p>
    </div>
  ),
};
export const Phone: Story = {
  args: { type: "tel", inputMode: "tel", autoComplete: "tel", placeholder: "+380 XX XXX XX XX" },
  render: (args) => <div className="max-w-sm space-y-2"><Label htmlFor={args.id}>Телефон</Label><Input {...args} /></div>,
};
