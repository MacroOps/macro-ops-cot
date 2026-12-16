import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { ModuleKind, transpileModule } from "typescript";
import { describe, expect, it } from "vitest";
import { COLLECTIVE_PLAN_UIDS, isCollectivePlanUid } from "./plans";
import { canAccessTier, flagsFromPlan, hasProductAccess } from "./entitlements";

// Execute the actual Deno helper with only its environment and JWKS setup stubbed.
// Plan recognition stays real; no token verification or network calls are needed.
const server = { exports: {} as {
  COLLECTIVE_PLAN_UIDS: readonly string[];
  isCollectivePlanUid: (uid: string | null) => boolean;
  isTurningPointPlanUid: (uid: string | null) => boolean;
  isStaffPlanUid: (uid: string | null) => boolean;
} };
runInNewContext(
  transpileModule(
    readFileSync("supabase/functions/_shared/outseta-jwt.ts", "utf8"),
    { compilerOptions: { module: ModuleKind.CommonJS } },
  ).outputText,
  {
    exports: server.exports,
    Deno: { env: { get: () => undefined } },
    URL,
    require: (id: string) => {
      if (id !== "npm:jose@5") throw new Error(`Unexpected import: ${id}`);
      return { createRemoteJWKSet: () => undefined };
    },
  },
);

describe("new Collective yearly plan", () => {
  const uid = "MQvDwxWY";

  it("is recognized as Collective by both the browser and server", () => {
    expect(isCollectivePlanUid(uid)).toBe(true);
    expect(server.exports.isCollectivePlanUid(uid)).toBe(true);
    expect([...server.exports.COLLECTIVE_PLAN_UIDS]).toEqual([...COLLECTIVE_PLAN_UIDS]);
    for (const missing of [null, "", "unknown-plan"]) {
      expect(isCollectivePlanUid(missing)).toBe(false);
      expect(server.exports.isCollectivePlanUid(missing)).toBe(false);
    }
  });

  it("grants Collective and Turning Point access, but not staff access", () => {
    const flags = flagsFromPlan(uid);
    expect(flags).toEqual({ isCollective: true, isTurningPoint: false, isStaff: false });
    expect(hasProductAccess(flags)).toBe(true);
    expect(canAccessTier("collective", flags)).toBe(true);
    expect(canAccessTier("tp", flags)).toBe(true);
    expect(canAccessTier("staff", flags)).toBe(false);
    expect(server.exports.isTurningPointPlanUid(uid)).toBe(false);
    expect(server.exports.isStaffPlanUid(uid)).toBe(false);
  });

  it.each(["xmeVBjQV", "wQXNjaWK", "L9P3JEQJ", "L9Plrn9J"])(
    "has the same access as existing Collective plan %s",
    (existingUid) => {
      expect(flagsFromPlan(uid)).toEqual(flagsFromPlan(existingUid));
      for (const tier of ["tp", "collective", "staff"] as const) {
        expect(canAccessTier(tier, flagsFromPlan(uid))).toBe(canAccessTier(tier, flagsFromPlan(existingUid)));
      }
      expect(server.exports.isCollectivePlanUid(uid)).toBe(server.exports.isCollectivePlanUid(existingUid));
    },
  );
});