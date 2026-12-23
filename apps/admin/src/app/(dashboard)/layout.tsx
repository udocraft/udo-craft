import * as React from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { ConfirmHost } from "@/components/confirm-action";
import { PermissionsProvider } from "@/components/permissions";
import { requireAdminPermission } from "@/lib/authz/guard";
import { createClient } from "@/lib/supabase/server";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const [{ data: { user } }, authz] = await Promise.all([supabase.auth.getUser(), requireAdminPermission("admin.access")]);

  const permissions = authz.ok ? [...authz.permissions] : [];

  const sidebarUser = {
    name: user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Admin",
    email: user?.email || "",
    avatar: user?.user_metadata?.avatar_url || "",
    role: user?.user_metadata?.role || "manager",
  };

  return (
    <SidebarProvider className="bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-(--z-toast) focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:shadow"
      >
        До основного вмісту
      </a>
      <AppSidebar user={sidebarUser} canManageUsers={permissions.includes("users.manage")} />
      {/* SidebarInset renders the page's single <main> landmark. tabular-nums: prices,
          quantities, dates and order numbers line up across the ops screens. */}
      <SidebarInset id="main-content" tabIndex={-1} className="overflow-hidden flex flex-col bg-background tabular-nums outline-none">
        {authz.ok && !permissions.includes("orders.manage") && (
          <p role="status" className="shrink-0 border-b border-border bg-muted px-4 py-2 text-sm text-muted-foreground">
            Режим перегляду: ви бачите дані, але зміни не зберігаються.
          </p>
        )}
        <div className="flex-1 flex flex-col overflow-hidden">
          <PermissionsProvider permissions={permissions}>{children}</PermissionsProvider>
        </div>
      </SidebarInset>
      <ConfirmHost />
    </SidebarProvider>
  );
}
