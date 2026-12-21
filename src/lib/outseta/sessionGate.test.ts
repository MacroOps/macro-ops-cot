import { describe, expect, it } from "vitest";
import { isJwtExpired, resolveSessionGate } from "./sessionGate";

const NOW = 1_800_000_000_000;
const enc = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const jwt = (payload: unknown) => `${enc({ alg: "RS256" })}.${enc(payload)}.sig`;
const valid = jwt({ sub: "p", exp: NOW / 1000 + 3600 });
const expired = jwt({ sub: "p", exp: NOW / 1000 - 3600 });
const gate = (over: Partial<Parameters<typeof resolveSessionGate>[0]>) =>
  resolveSessionGate({ providerLoading: true, embedPresent: true, token: valid, nowMs: NOW, timedOut: false, ...over });

describe("session gate: the loader can never last forever", () => {
  it("follows the provider once it has answered", () => {
    expect(gate({ providerLoading: false })).toBe("ready");
    expect(gate({ providerLoading: false, token: null, timedOut: true })).toBe("ready");
  });

  it("shows the log in prompt as soon as there is no saved session, even while the provider still waits", () => {
    expect(gate({ token: null })).toBe("signedOut");
    expect(gate({ token: null, timedOut: true })).toBe("signedOut");
  });

  it("drops a session that is past its date instead of waiting for Outseta", () => {
    expect(gate({ token: expired })).toBe("expired");
    expect(gate({ token: expired, timedOut: true })).toBe("expired");
  });

  it("keeps loading for a valid session only until the time limit, then offers recovery", () => {
    expect(gate({})).toBe("loading");
    expect(gate({ timedOut: true })).toBe("unconfirmed");
  });

  it("offers recovery when the token cannot be read", () => {
    expect(gate({ token: undefined })).toBe("loading");
    expect(gate({ token: undefined, timedOut: true })).toBe("unconfirmed");
  });

  it("offers recovery at once when Outseta's script is missing", () => {
    expect(gate({ embedPresent: false })).toBe("unconfirmed");
  });

  it("never guesses expiry from an unreadable token", () => {
    expect(isJwtExpired("not-a-jwt", NOW)).toBe(false);
    expect(isJwtExpired(jwt({ sub: "p" }), NOW)).toBe(false);
    expect(isJwtExpired(expired, NOW)).toBe(true);
    expect(isJwtExpired(valid, NOW)).toBe(false);
  });
});
