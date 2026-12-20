import { describe, expect, it } from "vitest";
import { canAccessPath, pathAccessTier, type AccessFlags } from "./entitlements";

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

  it.each(["/signals/rankings", "/tp/dean-portfolio", "/tpmr/market-overview"])(
    "%s keeps Turning Point access",
    (path) => {
      expect(pathAccessTier(path)).toBe("tp");
      for (const flags of [tp, collective, staff]) expect(canAccessPath(path, flags)).toBe(true);
    },
  );
});