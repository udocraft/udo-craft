import type { Meta, StoryObj } from "@storybook/react-vite";
import { FileViewer } from "@udo/ui/components/file-viewer";

const meta = { title: "Components/FileViewer", component: FileViewer, tags: ["!autodocs"], args: { url: "#/files/logo.ai", onClose: () => {} } } satisfies Meta<typeof FileViewer>;
export default meta;
export const UnsupportedFile: StoryObj<typeof meta> = {};
