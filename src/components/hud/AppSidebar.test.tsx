import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";

const access = vi.hoisted(() => ({ isCollective: true, isTurningPoint: false, isStaff: false }));
vi.mock("@/hooks/useCollectiveAccess", () => ({
  useEntitlements: () => ({ ...access, canViewAs: false }),
}));
vi.mock("@outseta/react", () => ({ useOutseta: () => ({ user: null }) }));
vi.mock("@/components/hud/ThemeProvider", () => ({ useTheme: () => ({ theme: "light", toggle: vi.fn() }) }));
vi.mock("@/components/hud/AlertsInbox", () => ({ AlertsInbox: () => null }));
vi.mock("@/lib/workspaces", () => ({
  listWorkspaces: () => [{ id: "research-desk", name: "Research Desk", items: [] }],
  createWorkspace: vi.fn(),
}));

const DUAL_TREND_LINKS = [
  ["S&P 500", "/tpmr/dual-trend/sp500"],
  ["S&P 400", "/tpmr/dual-trend/sp400"],
  ["S&P 600", "/tpmr/dual-trend/sp600"],
  ["ETF Sector", "/tpmr/dual-trend/etf-sector"],
  ["ETF Industry", "/tpmr/dual-trend/etf-industry"],
  ["ETF Thematic", "/tpmr/dual-trend/etf-thematic"],
  ["ETF Global", "/tpmr/dual-trend/etf-global"],
  ["ETF Index / Style / Factor", "/tpmr/dual-trend/etf-style-factor"],
  ["ETF Commodity / Crypto", "/tpmr/dual-trend/etf-commodity-crypto"],
  ["Gold & Silver Miners", "/tpmr/dual-trend/gold-silver-miners"],
  ["Thematic Stocks", "/tpmr/dual-trend/thematic"],
] as const;

function showSidebar(tier: "collective" | "tp" | "staff") {
  Object.assign(access, { isCollective: tier === "collective", isTurningPoint: tier === "tp", isStaff: tier === "staff" });
  render(<MemoryRouter initialEntries={["/"]}><SidebarProvider><AppSidebar /></SidebarProvider></MemoryRouter>);
}

describe("Positioning sidebar access", () => {
  it.each(["collective", "staff"] as const)("shows the four Positioning links for %s, without removed items", (tier) => {
    showSidebar(tier);
    // The active / route opens this group; close and reopen to exercise its control.
    fireEvent.click(screen.getByRole("button", { name: "Positioning (CoT)" }));
    fireEvent.click(screen.getByRole("button", { name: "Positioning (CoT)" }));
    for (const [name, path] of [
      ["Global Positioning", "/"], ["Asset Detail", "/asset/ES"],
      ["Sector Aggregates", "/sectors"], ["News & Divergence", "/news"],
    ]) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", path);
    }
    expect(screen.queryByText("Eurex Positioning")).not.toBeInTheDocument();
    expect(screen.queryByText("Offsides (Extremes)")).not.toBeInTheDocument();
  });

  it("keeps Positioning unavailable to Turning Point", () => {
    showSidebar("tp");
    expect(screen.queryByRole("button", { name: "Positioning (CoT)" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "TPMR Overview" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dual Trend Portfolio" })).toBeInTheDocument();
  });
});

describe("Signals Lab sidebar access", () => {
  it.each(["collective", "tp"] as const)("hides Signals Lab from %s", (tier) => {
    showSidebar(tier);
    expect(screen.queryByRole("button", { name: "Signals Lab" })).not.toBeInTheDocument();
    for (const name of ["Explorer", "Scanner", "Rankings", "Trend Signals", "Risk Composite", "Sector Trends"]) {
      expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "Dual Trend Portfolio" })).toBeInTheDocument();
  });

  it("keeps Signals Lab for staff", () => {
    showSidebar("staff");
    fireEvent.click(screen.getByRole("button", { name: "Signals Lab" }));
    for (const [name, path] of [
      ["Explorer", "/signals/explorer"], ["Scanner", "/signals/scanner"], ["Rankings", "/signals/rankings"],
      ["Trend Signals", "/tp/trend-signals"], ["Risk Composite", "/tp/risk-composite"], ["Sector Trends", "/tp/sector-trends"],
    ]) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", path);
    }
  });
});

describe("Turning Point-only sidebar layout", () => {
  it("keeps Dual Trend expanded without a toggle", () => {
    showSidebar("tp");

    expect(screen.getByText("Workspaces", { exact: true })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Dual Trend" })).not.toBeInTheDocument();
    expect(screen.getByText("Dual Trend", { exact: true })).toBeInTheDocument();
    for (const [name, path] of DUAL_TREND_LINKS) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", path);
    }
  });

  it.each(["collective", "staff"] as const)("keeps Dual Trend collapsible for %s", (tier) => {
    showSidebar(tier);

    const toggle = screen.getByRole("button", { name: "Dual Trend" });
    expect(screen.queryByRole("link", { name: "S&P 500" })).not.toBeInTheDocument();

    fireEvent.click(toggle);
    for (const [name, path] of DUAL_TREND_LINKS) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", path);
    }

    fireEvent.click(toggle);
    expect(screen.queryByRole("link", { name: "S&P 500" })).not.toBeInTheDocument();
  });
});

describe("My Workspaces access", () => {
  it.each(["collective", "tp"] as const)("hides the workspace list and New workspace from %s members", (tier) => {
    showSidebar(tier);

    expect(screen.queryByText("My Workspaces", { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Research Desk/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New workspace" })).not.toBeInTheDocument();
  });

  it("keeps the workspace list and New workspace visible for staff", () => {
    showSidebar("staff");

    expect(screen.getByText("My Workspaces", { exact: true })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Research Desk/ })).toHaveAttribute("href", "/workspace/research-desk");
    expect(screen.getByRole("button", { name: "New workspace" })).toBeInTheDocument();
  });
});
