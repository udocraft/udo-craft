import type { Meta, StoryObj } from "@storybook/react-vite";
import { Package, Users } from "lucide-react";
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupLabel, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

const meta = { title: "Admin/Sidebar", component: Sidebar, globals: { theme: "Admin" }, tags: ["!autodocs"], parameters: { layout: "fullscreen" } } satisfies Meta<typeof Sidebar>;
export default meta;
export const Default: StoryObj<typeof meta> = { render: () => <SidebarProvider><Sidebar><SidebarContent><SidebarGroup><SidebarGroupLabel>CRM</SidebarGroupLabel><SidebarMenu><SidebarMenuItem><SidebarMenuButton isActive><Package />Замовлення</SidebarMenuButton></SidebarMenuItem><SidebarMenuItem><SidebarMenuButton><Users />Клієнти</SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarGroup></SidebarContent></Sidebar><SidebarInset><div className="p-4"><SidebarTrigger /></div></SidebarInset></SidebarProvider> };
