import type { Meta, StoryObj } from "@storybook/react-vite";
import { Section } from "@udo/ui/components/ui/section";
import { SectionHeader } from "@udo/ui/components/ui/section-header";

const meta = { title: "Layout/Section", component: Section, parameters: { layout: "fullscreen" }, render: (args) => <Section {...args}><SectionHeader eyebrow="Процес" title="Від ідеї до посилки" lede="Три кроки, без менеджерів і очікування." /></Section> } satisfies Meta<typeof Section>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Muted: Story = { args: { tone: "muted" } };
export const Inverse: Story = { args: { tone: "inverse" } };
