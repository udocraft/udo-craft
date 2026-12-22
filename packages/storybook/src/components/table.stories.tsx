import type { Meta, StoryObj } from "@storybook/react-vite";
import { Badge } from "@udo/ui/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@udo/ui/components/ui/table";

const meta = { title: "Components/Table", component: Table } satisfies Meta<typeof Table>;
export default meta;
export const Default: StoryObj<typeof meta> = {
  render: () => <Table><TableHeader><TableRow><TableHead>Замовлення</TableHead><TableHead>Статус</TableHead><TableHead className="text-right">Сума</TableHead></TableRow></TableHeader><TableBody>{[["1024", "8 376 ₴"], ["1025", "12 040 ₴"]].map(([id, sum]) => <TableRow key={id}><TableCell>№ {id}</TableCell><TableCell><Badge variant="info">Новий</Badge></TableCell><TableCell className="text-right tabular-nums">{sum}</TableCell></TableRow>)}</TableBody></Table>,
};
