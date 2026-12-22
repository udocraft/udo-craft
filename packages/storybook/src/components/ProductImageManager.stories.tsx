import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { ProductImageManager, type ProductImageManagerProps } from "@udo/ui/components/ProductImageManager";
import { BACK, FRONT } from "../sample";

function Stateful(props: ProductImageManagerProps) {
  const [images, setImages] = useState(props.images);
  return <ProductImageManager {...props} images={images} onChange={setImages} />;
}
const meta = { title: "Components/ProductImageManager", component: ProductImageManager, args: { images: [], onChange: () => {}, uploadUrl: "/not-available-in-storybook" }, render: (args) => <Stateful {...args} /> } satisfies Meta<typeof ProductImageManager>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Empty: Story = {};
export const WithImages: Story = { args: { images: [{ url: FRONT, key: "front", label: "Перед", is_customizable: true }, { url: BACK, key: "back", label: "Зад", is_customizable: false }] as ProductImageManagerProps["images"] } };
