import type { Meta, StoryObj } from "@storybook/react-vite";
import { toast } from "sonner";
import { Button } from "@udo/ui/components/ui/button";
import { Toaster } from "@udo/ui/components/ui/sonner";

const meta = { title: "Components/Toaster", component: Toaster } satisfies Meta<typeof Toaster>;
export default meta;
export const Default: StoryObj<typeof meta> = { render: () => <><Toaster /><div className="flex flex-wrap gap-3"><Button variant="outline" onClick={() => toast.success("Зміни збережено")}>Успіх</Button><Button variant="outline" onClick={() => toast.error("Не вдалося зберегти", { description: "Перевірте з'єднання і спробуйте ще раз." })}>Помилка</Button></div></> };
