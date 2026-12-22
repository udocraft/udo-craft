import type { Meta, StoryObj } from "@storybook/react-vite";
import { Input } from "@udo/ui/components/ui/input";
import { Label } from "@udo/ui/components/ui/label";

const meta = { title: "Components/Label", component: Label, args: { children: "Назва компанії", htmlFor: "company" }, render: (args) => <div className="max-w-sm space-y-2"><Label {...args} /><Input id="company" /></div> } satisfies Meta<typeof Label>;
export default meta;
export const Default: StoryObj<typeof meta> = {};
