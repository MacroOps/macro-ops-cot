import { describe, expect, it } from "vitest";
import { canAccessPath, homePath, pathAccessTier, type AccessFlags } from "./entitlements";

const collective: AccessFlags = { isCollective: true, isTurningPoint: false, isStaff: false };
const tp: AccessFlags = { isCollective: false, isTurningPoint: true, isStaff: false };
const staff: AccessFlags = { isCollective: false, isTurningPoint: false, isStaff: true };

describe("Positioning route access", () => {
  it.each(["/", "/asset/ES", "/asset/GC", "/asset/ES?tab=history", "/sectors", "/news"])(
    "%s is Collective, remains available to staff, and stays unavailable to Turning Point",
    (path) => {
      expect(pathAccessTier(path)).toBe("collective");
      expect(canAccessPath(path, collective)).toBe(true);
      expect(canAccessPath(path, staff)).toBe(true);
      expect(canAccessPath(path, tp)).toBe(false);
    },
  );

  it.each(["/eurex", "/offsides", "/overview", "/asset-other", "/newsroom", "/sectors-other"])(
    "%s stays staff-only",
    (path) => {
      expect(pathAccessTier(path)).toBe("staff");
      expect(canAccessPath(path, collective)).toBe(false);
      expect(canAccessPath(path, tp)).toBe(false);
      expect(canAccessPath(path, staff)).toBe(true);
    },
  );

  it.each(["/tp/dean-portfolio", "/tpmr/market-overview", "/tpmr/tctm-live", "/tpmr/dual-trend/etf-sector"])(
    "%s keeps Turning Point access",
    (path) => {
      expect(pathAccessTier(path)).toBe("tp");
      for (const flags of [tp, collective, staff]) expect(canAccessPath(path, flags)).toBe(true);
    },
  );
});

describe("Signals Lab access", () => {
  it.each([
    "/signals/explorer", "/signals/scanner", "/signals/rankings",
    "/tp/breadth", "/tp/trend-signals", "/tp/risk-composite", "/tp/sector-trends",
  ])("%s is staff-only", (path) => {
    expect(pathAccessTier(path)).toBe("staff");
    expect(canAccessPath(path, collective)).toBe(false);
    expect(canAccessPath(path, tp)).toBe(false);
    expect(canAccessPath(path, staff)).toBe(true);
  });
});

describe("Landing page", () => {
  it("sends Turning Point to TPMR Market Overview, which Turning Point can open", () => {
    expect(homePath(tp)).toBe("/tpmr/market-overview");
    expect(canAccessPath(homePath(tp), tp)).toBe(true);
  });

  it("keeps the Collective and staff landing pages", () => {
    expect(homePath(collective)).toBe("/classic-hud");
    expect(homePath(staff)).toBe("/overview");
    expect(canAccessPath(homePath(collective), collective)).toBe(true);
  });
});
