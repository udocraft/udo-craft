import type { Meta, StoryObj } from "@storybook/react-vite";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@udo/ui/components/ui/accordion";

const meta = { title: "Components/Accordion", component: Accordion } satisfies Meta<typeof Accordion>;
export default meta;
export const Default: StoryObj<typeof meta> = {
  render: () => <Accordion defaultValue={["time"]} className="max-w-lg"><AccordionItem value="time"><AccordionTrigger>Скільки триває виготовлення?</AccordionTrigger><AccordionContent>Зазвичай 5–7 робочих днів.</AccordionContent></AccordionItem><AccordionItem value="min"><AccordionTrigger>Чи є мінімальна кількість?</AccordionTrigger><AccordionContent>Ні, можна замовити один виріб.</AccordionContent></AccordionItem></Accordion>,
};
