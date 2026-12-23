import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppShell } from "./AppShell";

const access = vi.hoisted(() => ({
  isLoading: false,
  sessionUnconfirmed: false,
  signedIn: false,
  hasAccess: false,
  isCollective: false,
  isTurningPoint: false,
  isStaff: false,
  canViewAs: false,
  viewAs: "staff",
}));

vi.mock("@/hooks/useCollectiveAccess", () => ({
  useEntitlements: () => access,
}));
vi.mock("@/components/ui/sidebar", () => ({
  SidebarProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  SidebarTrigger: () => <button type="button">Toggle sidebar</button>,
}));
vi.mock("./AppSidebar", () => ({ AppSidebar: () => <div>Member sidebar</div> }));
vi.mock("./PaywallGate", () => ({
  PaywallGate: ({ signedIn }: { signedIn: boolean }) => (
    <div>{signedIn ? "Subscription required" : "Log in to continue"}</div>
  ),
  SessionUnconfirmedGate: () => <div>We couldn't confirm your session</div>,
}));
vi.mock("./RegimeRibbon", () => ({ RegimeRibbon: () => null }));
vi.mock("./GlobalScrubber", () => ({ GlobalScrubber: () => null }));
vi.mock("./HudLoader", () => ({ HudLoader: () => <div>Loading session</div> }));

function renderShell() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <AppShell title="Global Positioning">
        <div>Page content</div>
      </AppShell>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  Object.assign(access, {
    isLoading: false,
    sessionUnconfirmed: false,
    signedIn: false,
    hasAccess: false,
    isCollective: false,
    isTurningPoint: false,
    isStaff: false,
    canViewAs: false,
    viewAs: "staff",
  });
});

describe("AppShell gated headers", () => {
  it.each([
    ["loading", { isLoading: true }, "Loading session"],
    ["signed out", {}, "Log in to continue"],
    ["no access", { signedIn: true }, "Subscription required"],
    ["session unconfirmed", { sessionUnconfirmed: true }, "We couldn't confirm your session"],
  ])("uses the Foundation Macro header without Live when %s", (_state, overrides, gateText) => {
    Object.assign(access, overrides);
    renderShell();

    expect(screen.getByRole("heading", { name: "Foundation Macro" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Global Positioning" })).not.toBeInTheDocument();
    expect(screen.queryByText("Live", { exact: true })).not.toBeInTheDocument();
    expect(screen.getByText(gateText)).toBeInTheDocument();
  });

  it("keeps the page title and Live for a signed-in member", () => {
    Object.assign(access, {
      signedIn: true,
      hasAccess: true,
      isCollective: true,
    });
    renderShell();

    expect(screen.getByRole("heading", { name: "Global Positioning" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Foundation Macro" })).not.toBeInTheDocument();
    expect(screen.getByText("Live", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("Member sidebar")).toBeInTheDocument();
    expect(screen.getByText("Page content")).toBeInTheDocument();
  });
});
