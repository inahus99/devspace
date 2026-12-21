import {
  BarChart3, BookOpen, CalendarDays, ChevronsLeft, ChevronsRight, Dumbbell, Layers, LayoutDashboard, Library,
  LogOut, Moon, Plus, Search, Settings, Sun,
} from "lucide-react";
import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router";
import { Kbd, modKey } from "@/components/common/states";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useTheme } from "@/hooks/useTheme";
import { api } from "@/lib/api";
import { useMe } from "@/lib/queries";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui";
import { useQueryClient } from "@tanstack/react-query";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/workspaces", label: "My Workspaces", icon: Layers, end: true },
  { to: "/calendar", label: "Master Calendar", icon: CalendarDays },
  { to: routes.resources(), label: "Resource Library", icon: Library },
  { to: "/books", label: "Bookshelf", icon: BookOpen },
  { to: "/fitness", label: "Fitness", icon: Dumbbell },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
];

function NavItem({ to, label, icon: Icon, end, collapsed }: { to: string; label: string; icon: typeof Layers; end?: boolean; collapsed: boolean }) {
  const link = (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          "flex h-[34px] items-center gap-2.5 rounded-lg px-2.5 text-[13px] text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
          isActive && "bg-sidebar-accent font-medium text-primary",
          collapsed && "justify-center px-0",
        )
      }
    >
      <Icon className="size-4 shrink-0" />
      {collapsed ? <span className="sr-only">{label}</span> : <span className="truncate">{label}</span>}
    </NavLink>
  );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

export function Sidebar({ mobile }: { mobile?: boolean }) {
  const collapsedPref = useUi((s) => s.sidebarCollapsed);
  const collapsed = mobile ? false : collapsedPref;
  const toggleSidebar = useUi((s) => s.toggleSidebar);
  const setPaletteOpen = useUi((s) => s.setPaletteOpen);
  const openCapture = useUi((s) => s.openCapture);
  const { data: me } = useMe();
  const { toggle } = useTheme();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const logout = async () => {
    await api.post("/auth/logout").catch(() => {});
    qc.clear();
    qc.setQueryData(["me"], null);
    navigate("/login");
  };

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200",
        mobile ? "w-full" : collapsed ? "w-14" : "w-64",
      )}
      aria-label="Main navigation"
    >
      {/* Brand / account */}
      <div className={cn("flex h-12 items-center gap-2 px-3", collapsed && "justify-center px-0")}>
        <DropdownMenu>
          <DropdownMenuTrigger className="flex min-w-0 items-center gap-2 rounded-md px-1 py-1 text-left hover:bg-sidebar-accent">
            <img src="/favicon.svg" alt="" className="size-6 shrink-0" />
            {!collapsed ? (
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold leading-4">DevSpace</span>
                <span className="block truncate text-2xs text-muted-foreground">{me?.displayName || me?.email}</span>
              </span>
            ) : null}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">{me?.email}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate(routes.settings())}>
              <Settings /> Settings
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={toggle}>
              <Sun className="dark:hidden" />
              <Moon className="hidden dark:block" /> Toggle theme
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void logout()}>
              <LogOut /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Search & quick action */}
      <div className={cn("flex gap-1.5 px-3 pb-2", collapsed && "flex-col items-center px-2")}>
        <SidebarButton collapsed={collapsed} label="Search" onClick={() => setPaletteOpen(true)} className="flex-1">
          <Search className="size-4 shrink-0" />
          {!collapsed ? (
            <>
              <span className="flex-1 text-left">Search…</span>
              <Kbd>{modKey} K</Kbd>
            </>
          ) : null}
        </SidebarButton>
        <QuickAddMenu collapsed={collapsed} onPick={(k) => openCapture(k)} />
      </div>

      <nav className={cn("space-y-0.5 px-3", collapsed && "px-2")}>
        {NAV.map((n) => (
          <NavItem key={n.to} {...n} collapsed={collapsed} />
        ))}
      </nav>

      <div className="flex-1" />

      {/* Footer */}
      <div className={cn("flex items-center gap-1 border-t border-sidebar-border px-3 py-2", collapsed && "flex-col px-2")}>
        <NavItem to="/settings" label="Settings" icon={Settings} collapsed={collapsed} />
        {!collapsed ? <div className="flex-1" /> : null}
        <SidebarIcon label="Toggle theme" onClick={toggle}>
          <Sun className="size-4 dark:hidden" />
          <Moon className="hidden size-4 dark:block" />
        </SidebarIcon>
        {!mobile ? (
          <SidebarIcon label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={toggleSidebar}>
            {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
          </SidebarIcon>
        ) : null}
      </div>
    </aside>
  );
}

function SidebarButton({ collapsed, label, onClick, children, className }: { collapsed: boolean; label: string; onClick: () => void; children: ReactNode; className?: string }) {
  const btn = (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "flex h-8 items-center gap-2 rounded-md border border-sidebar-border bg-background/60 px-2 text-[13px] text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
        collapsed && "w-9 justify-center px-0",
        className,
      )}
    >
      {children}
    </button>
  );
  if (!collapsed) return btn;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{btn}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

function SidebarIcon({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

const QUICK_ADD = [
  ["resource", "Resource"],
  ["dsa", "DSA problem"],
  ["lld", "LLD exercise"],
  ["activity", "Activity"],
  ["book", "Book"],
  ["workspace", "Workspace"],
] as const;

function QuickAddMenu({ collapsed, onPick }: { collapsed: boolean; onPick: (k: (typeof QUICK_ADD)[number][0]) => void }) {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger
            className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground transition-opacity hover:opacity-90"
            aria-label="Create new"
          >
            <Plus className="size-4" />
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side={collapsed ? "right" : "bottom"}>Create new</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Quick capture</DropdownMenuLabel>
        {QUICK_ADD.map(([k, label]) => (
          <DropdownMenuItem key={k} onSelect={() => onPick(k)}>
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
