import { NavLink, useLocation } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  Layers,
  Newspaper,
  FlaskConical,
  Settings,
  LogOut,
  Moon,
  Sun,
  LayoutDashboard,
  Waves,
  Gauge,
  Network,
  GitBranch,
  LineChart,
  Calculator,
  ChevronDown,
  Compass,
  Crosshair,
  ShieldAlert,
  Globe2,
  LayoutGrid,
  Plus,
  Sparkles,
  Bell,
  Telescope,
  Flame,
  Users,
  User,
  Briefcase,
} from "lucide-react";
import { listWorkspaces, createWorkspace } from "@/lib/workspaces";
import foundationMacroLogo from "@/assets/foundation-macro-logo.png";
import foundationMacroLogoDark from "@/assets/foundation-macro-logo-dark.png";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useOutseta } from "@outseta/react";
import { useEntitlements } from "@/hooks/useCollectiveAccess";
import { signOutOfOutseta } from "@/lib/outseta/session";
import { useTheme } from "@/components/hud/ThemeProvider";
import { AlertsInbox } from "@/components/hud/AlertsInbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { canAccessTier, type AccessFlags, type AccessTier, type ViewAsMode } from "@/lib/outseta/entitlements";

type Leaf = { title: string; url: string; access?: AccessTier };
type Group = { title: string; icon: any; url?: string; access?: AccessTier; children?: Leaf[] };

const NAV: Group[] = [
  { title: "Overview", icon: LayoutDashboard, url: "/overview", access: "staff" },
  { title: "Classic HUD", icon: LayoutGrid, url: "/classic-hud", access: "collective" },
  { title: "Macro Portfolio", icon: BarChart3, url: "/portfolio", access: "collective" },
  { title: "Daily Briefing", icon: Sparkles, url: "/briefing", access: "staff" },
  { title: "Heatmap", icon: Flame, url: "/heatmap", access: "staff" },
  { title: "Analogs", icon: Telescope, url: "/analogs", access: "staff" },
  { title: "Alerts", icon: Bell, url: "/alerts", access: "staff" },
  { title: "Community Alpha", icon: Users, url: "/community-alpha", access: "collective" },
  { title: "Backtests Lab", icon: FlaskConical, url: "/backtests", access: "staff" },
  { title: "Trend Fragility", icon: GitBranch, url: "/trend-fragility", access: "staff" },
  { title: "Risk Cycle", icon: Gauge, url: "/risk-cycle", access: "staff" },
  { title: "Market Internals", icon: Network, url: "/market-internals", access: "staff" },
  {
    title: "Breadth",
    icon: Waves,
    children: [
      { title: "Overview", url: "/breadth/overview", access: "staff" },
      { title: "Components", url: "/breadth/components", access: "staff" },
      { title: "Thrusts", url: "/breadth/thrusts", access: "staff" },
      { title: "Capitulation", url: "/breadth/capitulation", access: "staff" },
    ],
  },
  {
    title: "Positioning (CoT)",
    icon: Activity,
    children: [
      { title: "Global Positioning", url: "/", access: "collective" },
      { title: "Asset Detail", url: "/asset/ES", access: "collective" },
      { title: "Sector Aggregates", url: "/sectors", access: "collective" },
      { title: "News & Divergence", url: "/news", access: "collective" },
    ],
  },
  {
    title: "Macro",
    icon: LineChart,
    children: [
      { title: "MO Indicators", url: "/macro/mo-indicators", access: "staff" },
      { title: "US Growth", url: "/macro/us-growth", access: "staff" },
      { title: "Labor", url: "/macro/labor", access: "staff" },
      { title: "Global Growth", url: "/macro/global-growth", access: "staff" },
      { title: "Liquidity", url: "/macro/liquidity", access: "staff" },
      { title: "Inflation", url: "/macro/inflation", access: "staff" },
      { title: "Recession", url: "/macro/recession", access: "staff" },
      { title: "Implied Regime", url: "/macro/implied-regime", access: "staff" },
    ],
  },
  {
    title: "Tools",
    icon: Calculator,
    children: [
      { title: "Position Sizing", url: "/tools/position-sizing", access: "collective" },
    ],
  },
  { title: "Dual Trend Portfolio", icon: Briefcase, url: "/tp/dean-portfolio", access: "tp" },
  { title: "TPMR Overview", icon: Compass, url: "/tpmr/market-overview", access: "tp" },
  {
    title: "Dual Trend",
    icon: Crosshair,
    children: [
      { title: "S&P 500", url: "/tpmr/dual-trend/sp500", access: "tp" },
      { title: "S&P 400", url: "/tpmr/dual-trend/sp400", access: "tp" },
      { title: "S&P 600", url: "/tpmr/dual-trend/sp600", access: "tp" },
      { title: "ETF Sector", url: "/tpmr/dual-trend/etf-sector", access: "tp" },
      { title: "ETF Industry", url: "/tpmr/dual-trend/etf-industry", access: "tp" },
      { title: "ETF Thematic", url: "/tpmr/dual-trend/etf-thematic", access: "tp" },
      { title: "ETF Global", url: "/tpmr/dual-trend/etf-global", access: "tp" },
      { title: "ETF Index / Style / Factor", url: "/tpmr/dual-trend/etf-style-factor", access: "tp" },
      { title: "ETF Commodity / Crypto", url: "/tpmr/dual-trend/etf-commodity-crypto", access: "tp" },
      { title: "Gold & Silver Miners", url: "/tpmr/dual-trend/gold-silver-miners", access: "tp" },
      { title: "Thematic Stocks", url: "/tpmr/dual-trend/thematic", access: "tp" },
    ],
  },
  { title: "TCTM", icon: ShieldAlert, url: "/tpmr/tctm-live", access: "tp" },
  {
    title: "Signals Lab",
    icon: Globe2,
    children: [
      { title: "Explorer", url: "/signals/explorer", access: "staff" },
      { title: "Scanner", url: "/signals/scanner", access: "staff" },
      { title: "Rankings", url: "/signals/rankings", access: "staff" },
      { title: "Breadth", url: "/tp/breadth", access: "staff" },
      { title: "Trend Signals", url: "/tp/trend-signals", access: "staff" },
      { title: "Risk Composite", url: "/tp/risk-composite", access: "staff" },
      { title: "Sector Trends", url: "/tp/sector-trends", access: "staff" },
    ],
  },
];

function isLeafActive(pathname: string, url: string) {
  if (url === "/") return pathname === "/";
  if (url.startsWith("/asset/")) return pathname.startsWith("/asset/");
  return pathname === url || pathname.startsWith(url + "/");
}

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { pathname } = useLocation();
  const { isCollective, isTurningPoint, isStaff } = useEntitlements();
  const { theme } = useTheme();
  const logoSrc = theme === "dark" ? foundationMacroLogoDark : foundationMacroLogo;
  const flags: AccessFlags = { isCollective, isTurningPoint, isStaff };
  const turningPointOnly = isTurningPoint && !isCollective && !isStaff;
  const nav = NAV.map((item) => {
    if (item.children) {
      const children = item.children.filter((c) => canAccessTier(c.access ?? "staff", flags));
      return { ...item, children };
    }
    return item;
  }).filter((item) => {
    if (item.children) return item.children.length > 0;
    return canAccessTier(item.access ?? "staff", flags);
  });

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2 px-2 py-3">
          {collapsed ? (
            // Collapsed: show only the mark (left part of the logo) by clipping it.
            <div className="h-7 w-[26px] shrink-0 overflow-hidden">
              <img src={logoSrc} alt="Foundation Macro" className="h-7 w-auto max-w-none" />
            </div>
          ) : (
            <div className="flex flex-col gap-1 leading-tight min-w-0">
              <img src={logoSrc} alt="Foundation Macro" className="h-7 w-auto" />
              <span className="text-[9px] text-accent-deep tracking-[0.22em] uppercase">
                Terminus Platform
              </span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-[9px] uppercase tracking-[0.14em]">
            Workspaces
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {nav.map((item) =>
                item.children ? (
                  <NavGroup
                    key={item.title}
                    item={item}
                    pathname={pathname}
                    collapsed={collapsed}
                    alwaysExpanded={turningPointOnly && item.title === "Dual Trend"}
                  />
                ) : (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={isLeafActive(pathname, item.url!)}
                      tooltip={item.title}
                    >
                      <NavLink to={item.url!} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span className="text-xs">{item.title}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ),
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {!turningPointOnly && <WorkspacesGroup collapsed={collapsed} pathname={pathname} />}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border space-y-1">
        <ViewAsControl collapsed={collapsed} />
        <AccountFooter collapsed={collapsed} />
      </SidebarFooter>
    </Sidebar>
  );
}

function ViewAsControl({ collapsed }: { collapsed: boolean }) {
  const { canViewAs, viewAs, setViewAs } = useEntitlements();
  if (!canViewAs) return null;

  return (
    <div className={collapsed ? "px-1" : "px-2 pb-1"}>
      {!collapsed && (
        <label htmlFor="terminus-view-as" className="block text-[9px] uppercase tracking-[0.14em] text-muted-foreground mb-1">
          View as
        </label>
      )}
      <select
        id="terminus-view-as"
        value={viewAs}
        onChange={(e) => setViewAs(e.target.value as ViewAsMode)}
        className="w-full bg-sidebar border border-sidebar-border rounded-sm text-[10px] px-1.5 py-1 text-sidebar-foreground"
        title="Preview another product without changing Outseta"
        aria-label="View as"
      >
        <option value="staff">Staff</option>
        <option value="collective">Collective</option>
        <option value="tp">Turning Point</option>
      </select>
    </div>
  );
}

function AccountFooter({ collapsed }: { collapsed: boolean }) {
  const { user, openProfile, logout } = useOutseta();
  const { isStaff } = useEntitlements();
  const { theme, toggle } = useTheme();
  const name = user?.FullName || user?.FirstName || user?.Email?.split("@")[0] || "Account";
  const initial = (name.trim()[0] || "U").toUpperCase();

  return (
    <div className={`flex items-center gap-0.5 ${collapsed ? "flex-col" : ""}`}>
      <div className="flex flex-1 min-w-0 items-center gap-2 rounded-sm px-1.5 py-1.5 text-left">
        <div className="h-7 w-7 shrink-0 rounded-full bg-muted flex items-center justify-center text-[11px] font-semibold text-surface-foreground">
          {initial}
        </div>
        {!collapsed && (
          <span className="truncate text-xs text-sidebar-foreground">{name}</span>
        )}
      </div>
      {isStaff && <AlertsInbox />}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="p-1.5 rounded-sm text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
            aria-label="Settings"
            title="Settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" className="w-44">
          <DropdownMenuItem className="gap-2 text-xs" onSelect={() => openProfile()}>
            <User className="h-3.5 w-3.5" />
            <span>Profile</span>
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2 text-xs" onSelect={() => toggle()}>
            {theme === "light" ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            <span>{theme === "light" ? "Dark mode" : "Light mode"}</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="gap-2 text-xs" onSelect={() => void signOutOfOutseta(logout)}>
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function WorkspacesGroup({ collapsed, pathname }: { collapsed: boolean; pathname: string }) {
  const [ver, setVer] = useState(0);
  useEffect(() => {
    const h = () => setVer((x) => x + 1);
    window.addEventListener("mhud:workspaces-changed", h);
    return () => window.removeEventListener("mhud:workspaces-changed", h);
  }, []);
  const workspaces = useMemo(() => {
    void ver;
    return listWorkspaces();
  }, [ver]);

  return (
    <SidebarGroup>
      <SidebarGroupLabel className="text-[9px] uppercase tracking-[0.14em] flex items-center justify-between">
        <span>My Workspaces</span>
        {!collapsed && (
          <NavLink to="/workspace" className="text-muted-foreground hover:text-primary">
            <LayoutGrid className="h-3 w-3" />
          </NavLink>
        )}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {workspaces.length === 0 && !collapsed && (
            <div className="px-2 py-1 text-[10px] text-muted-foreground italic">No workspaces. Pin a chart to start.</div>
          )}
          {workspaces.map((w) => (
            <SidebarMenuItem key={w.id}>
              <SidebarMenuButton
                asChild
                isActive={pathname === `/workspace/${w.id}`}
                tooltip={w.name}
              >
                <NavLink to={`/workspace/${w.id}`} className="flex items-center gap-2">
                  <LayoutGrid className="h-4 w-4 shrink-0" />
                  {!collapsed && (
                    <>
                      <span className="text-xs truncate flex-1">{w.name}</span>
                      <span className="text-[9px] text-muted-foreground">{w.items.length}</span>
                    </>
                  )}
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
          {!collapsed && (
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={() => {
                  const name = prompt("Workspace name", "New Workspace");
                  if (name) createWorkspace(name);
                }}
                tooltip="New workspace"
              >
                <Plus className="h-4 w-4" />
                <span className="text-xs">New workspace</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

function NavGroup({
  item,
  pathname,
  collapsed,
  alwaysExpanded,
}: {
  item: Group;
  pathname: string;
  collapsed: boolean;
  alwaysExpanded: boolean;
}) {
  const hasActiveChild = !!item.children?.some((c) => isLeafActive(pathname, c.url));
  const [open, setOpen] = useState(hasActiveChild);

  useEffect(() => {
    if (hasActiveChild) setOpen(true);
  }, [hasActiveChild]);

  if (collapsed) {
    // In collapsed/icon mode, show parent icon as a button (links to first child)
    const first = item.children![0];
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          asChild
          isActive={hasActiveChild}
          tooltip={item.title}
        >
          <NavLink to={first.url} className="flex items-center gap-2">
            <item.icon className="h-4 w-4 shrink-0" />
          </NavLink>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }

  const menuSub = (
    <SidebarMenuSub>
      {item.children!.map((c) => (
        <SidebarMenuSubItem key={c.url}>
          <SidebarMenuSubButton asChild isActive={isLeafActive(pathname, c.url)}>
            <NavLink to={c.url} className="text-xs">
              {c.title}
            </NavLink>
          </SidebarMenuSubButton>
        </SidebarMenuSubItem>
      ))}
    </SidebarMenuSub>
  );

  return (
    <Collapsible
      open={alwaysExpanded || open}
      onOpenChange={alwaysExpanded ? undefined : setOpen}
      className="group/collapsible"
    >
      <SidebarMenuItem>
        {alwaysExpanded ? (
          <SidebarMenuButton asChild isActive={hasActiveChild} tooltip={item.title} className="w-full">
            <div>
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="text-xs flex-1 text-left">{item.title}</span>
            </div>
          </SidebarMenuButton>
        ) : (
          <CollapsibleTrigger asChild>
            <SidebarMenuButton
              isActive={hasActiveChild}
              tooltip={item.title}
              className="w-full"
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="text-xs flex-1 text-left">{item.title}</span>
              <ChevronDown
                className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`}
              />
            </SidebarMenuButton>
          </CollapsibleTrigger>
        )}
        <CollapsibleContent>{menuSub}</CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
}
