import type { Meta, StoryObj } from "@storybook/react-vite";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@udo/ui/components/ui/command";

const meta = { title: "Components/Command", component: Command } satisfies Meta<typeof Command>;
export default meta;
export const Default: StoryObj<typeof meta> = {
  render: () => <Command label="Пошук" className="h-auto max-w-md border"><CommandInput placeholder="Знайти…" /><CommandList><CommandEmpty>Нічого не знайдено</CommandEmpty><CommandGroup heading="Сторінки"><CommandItem>Замовлення<CommandShortcut>⌘1</CommandShortcut></CommandItem><CommandItem>Клієнти</CommandItem></CommandGroup></CommandList></Command>,
};
