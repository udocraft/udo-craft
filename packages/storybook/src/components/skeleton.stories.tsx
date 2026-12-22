import type { Meta, StoryObj } from "@storybook/react-vite";
import { Skeleton } from "@udo/ui/components/ui/skeleton";

const meta = { title: "Components/Skeleton", component: Skeleton } satisfies Meta<typeof Skeleton>;
export default meta;
export const ProductCard: StoryObj<typeof meta> = { render: () => <div className="w-64 space-y-3"><Skeleton className="h-64 rounded-xl" /><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/3" /></div> };
