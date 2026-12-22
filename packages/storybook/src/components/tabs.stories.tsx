import type { Meta, StoryObj } from "@storybook/react-vite";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@udo/ui/components/ui/tabs";
import { TabsList as AdminTabsList } from "@/components/ui/tabs";

function Example({ admin }: { admin: boolean }) {
  const List = admin ? AdminTabsList : TabsList;
  return (
    <Tabs defaultValue="main">
      <List><TabsTrigger value="main">Основне</TabsTrigger><TabsTrigger value="prices">Ціни</TabsTrigger><TabsTrigger value="stock" disabled>Склад</TabsTrigger></List>
      <TabsContent value="main">Назва, опис і фото товару.</TabsContent>
      <TabsContent value="prices">Ціна за кількість.</TabsContent>
    </Tabs>
  );
}
const meta = { title: "Components/Tabs", component: Tabs, parameters: { docs: { description: { component: "Admin wraps `TabsList` to default to the underlined `line` variant. The Admin view uses that wrapper." } } } } satisfies Meta<typeof Tabs>;
export default meta;
export const Default: StoryObj<typeof meta> = { render: (_args, { globals }) => <Example admin={globals.theme === "Admin"} /> };
