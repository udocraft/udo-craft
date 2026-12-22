import type { Meta, StoryObj } from "@storybook/react-vite";
import { Avatar, AvatarFallback, AvatarGroup, AvatarGroupCount } from "@udo/ui/components/ui/avatar";

const meta = { title: "Components/Avatar", component: Avatar } satisfies Meta<typeof Avatar>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Sizes: Story = { render: () => <div className="flex items-center gap-3">{(["sm", "default", "lg"] as const).map((s) => <Avatar key={s} size={s}><AvatarFallback>ОК</AvatarFallback></Avatar>)}</div> };
export const Group: Story = { render: () => <AvatarGroup><Avatar><AvatarFallback>ОК</AvatarFallback></Avatar><Avatar><AvatarFallback>МП</AvatarFallback></Avatar><AvatarGroupCount>+3</AvatarGroupCount></AvatarGroup> };
