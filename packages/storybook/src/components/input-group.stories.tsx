import type { Meta, StoryObj } from "@storybook/react-vite";
import { Search } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@udo/ui/components/ui/input-group";

const meta = { title: "Components/InputGroup", component: InputGroup } satisfies Meta<typeof InputGroup>;
export default meta;
type Story = StoryObj<typeof meta>;
export const SearchField: Story = { render: () => <InputGroup className="max-w-sm"><InputGroupAddon><Search aria-hidden="true" /></InputGroupAddon><InputGroupInput aria-label="Пошук" placeholder="Пошук товарів" /></InputGroup> };
export const WithUnit: Story = { render: () => <InputGroup className="max-w-40"><InputGroupInput aria-label="Ціна" inputMode="decimal" defaultValue="349" /><InputGroupAddon align="inline-end"><InputGroupText>₴</InputGroupText></InputGroupAddon></InputGroup> };
