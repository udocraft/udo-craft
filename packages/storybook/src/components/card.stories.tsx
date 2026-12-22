import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@udo/ui/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@udo/ui/components/ui/card";

const meta = { title: "Components/Card", component: Card, render: (args) => <Card {...args} className="max-w-sm"><CardHeader><CardTitle>Замовлення № 1024</CardTitle><CardDescription>24 футболки, друк спереду</CardDescription></CardHeader><CardContent className="tabular-nums">8 376 ₴</CardContent><CardFooter><Button variant="outline">Відкрити</Button></CardFooter></Card> } satisfies Meta<typeof Card>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Small: Story = { args: { size: "sm" } };
export const Glass: Story = { args: { variant: "glass" } };
