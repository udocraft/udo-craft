import type { Meta, StoryObj } from "@storybook/react-vite";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@udo/ui/components/ui/button";

const meta = {
  title: "Components/Button",
  component: Button,
  args: { children: "Зберегти" },
  argTypes: {
    variant: { control: "select", options: ["primary", "secondary", "outline", "ghost", "destructive", "inverse", "link"] },
    size: { control: "select", options: ["xs", "sm", "md", "lg", "icon"] },
  },
} satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
export const Variants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      {(["primary", "secondary", "outline", "ghost", "destructive", "link"] as const).map((v) => <Button key={v} variant={v}>{v}</Button>)}
    </div>
  ),
};
export const Sizes: Story = {
  render: () => <div className="flex flex-wrap items-center gap-3">{(["xs", "sm", "md", "lg"] as const).map((s) => <Button key={s} size={s}>{s}</Button>)}</div>,
};
export const WithIcon: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <Button><Plus data-icon="inline-start" />Додати товар</Button>
      <Button size="icon" variant="outline" aria-label="Видалити"><Trash2 /></Button>
    </div>
  ),
};
export const Loading: Story = { args: { disabled: true, children: <><Loader2 className="animate-spin" />Зберігаємо…</> } };
export const Disabled: Story = { args: { disabled: true } };
export const AsLink: Story = { args: { asChild: true, children: <a href="#order">Перейти до замовлення</a> } };
export const OnDark: Story = { render: () => <div className="inverse rounded-xl p-8"><Button variant="inverse">Створити мерч</Button></div> };
