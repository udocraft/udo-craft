import type { Meta, StoryObj } from "@storybook/react-vite";
import { MockupViewer } from "@udo/ui/components/MockupViewer";
import { BACK, FRONT } from "../sample";

const meta = { title: "Components/MockupViewer", component: MockupViewer, args: { images: { front: FRONT, back: BACK }, alt: "Футболка" }, render: (args) => <div className="size-80"><MockupViewer {...args} /></div> } satisfies Meta<typeof MockupViewer>;
export default meta;
type Story = StoryObj<typeof meta>;
export const FrontAndBack: Story = {};
export const CartThumbnail: Story = { render: (args) => <div className="size-14 overflow-hidden rounded-xl border"><MockupViewer {...args} /></div> };
export const SingleSide: Story = { args: { images: { front: FRONT } } };
export const NoImage: Story = { args: { images: {} } };
