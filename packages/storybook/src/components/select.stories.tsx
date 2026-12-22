import type { Meta, StoryObj } from "@storybook/react-vite";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@udo/ui/components/ui/select";

const SIZES = ["S", "M", "L", "XL"];
const meta = { title: "Components/Select", component: Select } satisfies Meta<typeof Select>;
export default meta;
type Story = StoryObj<typeof meta>;
const body = <><SelectTrigger aria-label="Розмір" className="w-48"><SelectValue placeholder="Оберіть розмір" /></SelectTrigger><SelectContent>{SIZES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></>;
export const Default: Story = { render: () => <Select>{body}</Select> };
export const Selected: Story = { render: () => <Select defaultValue="M">{body}</Select> };
export const Open: Story = { render: () => <Select defaultOpen defaultValue="M">{body}</Select>, parameters: { docs: { disable: true } }, tags: ["!autodocs"] };
export const Disabled: Story = { render: () => <Select disabled>{body}</Select> };
