import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@udo/ui/components/ui/button";
import { SectionHeader } from "@udo/ui/components/ui/section-header";

const meta = { title: "Layout/SectionHeader", component: SectionHeader, args: { title: "Популярні товари", lede: "Обирають найчастіше" } } satisfies Meta<typeof SectionHeader>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const WithAction: Story = { args: { action: <Button variant="outline">Усі товари</Button> } };
export const Centered: Story = { args: { align: "center", eyebrow: "Каталог" } };
