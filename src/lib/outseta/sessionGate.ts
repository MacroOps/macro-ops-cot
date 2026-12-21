import { jwtPayload } from "./plans";
import { clearSharedOutsetaCookie } from "./session";

/**
 * Outseta's getUser() never answers when the saved session is rejected (401) or removed
 * mid-check: it waits for the next login. The provider would then stay "loading" forever,
 * so the shell decides from the token itself and a time limit.
 */
export type SessionGate =
  | "loading" // session still being confirmed
  | "ready" // the provider answered (signed in or not)
  | "signedOut" // no saved session: show the log in prompt
  | "expired" // saved session past its date: drop it, show the log in prompt
  | "unconfirmed"; // no answer in time, or Outseta's script is missing: show recovery

/** How long the loader may wait for Outseta before the recovery panel replaces it. */
export const SESSION_WAIT_MS = 10_000;

/** string = saved token, null = none, undefined = cannot tell. */
export type SessionToken = string | null | undefined;

export function isJwtExpired(token: string, nowMs: number): boolean {
  const exp = jwtPayload(token)?.exp;
  // No readable expiry: never guess, let Outseta decide.
  return typeof exp === "number" && Number.isFinite(exp) && exp * 1000 <= nowMs;
}

export function resolveSessionGate(input: {
  providerLoading: boolean;
  embedPresent: boolean;
  token: SessionToken;
  nowMs: number;
  timedOut: boolean;
}): SessionGate {
  if (!input.providerLoading) return "ready";
  if (!input.embedPresent) return "unconfirmed";
  if (input.token === null) return "signedOut";
  if (typeof input.token === "string" && isJwtExpired(input.token, input.nowMs)) return "expired";
  return input.timedOut ? "unconfirmed" : "loading";
}

export function hasOutsetaEmbed(): boolean {
  return typeof window !== "undefined" && !!window.Outseta?.getAccessToken;
}

/** Reads the saved token without waiting. A token arriving in the URL after login counts. */
export function readSessionToken(): SessionToken {
  if (typeof window === "undefined") return undefined;
  const fromUrl = new URLSearchParams(window.location.search).get("access_token");
  if (fromUrl) return fromUrl;
  const embed = window.Outseta;
  if (!embed?.getAccessToken) return undefined;
  try {
    const value = embed.getAccessToken() as unknown;
    if (typeof value === "string") return value || null;
    if (value == null) return null;
    return undefined;
  } catch {
    return undefined;
  }
}

/** Remove a saved session everywhere it is kept (Outseta's storage and the shared cookie). */
export function dropSavedSession() {
  try {
    window.Outseta?.setAccessToken?.("");
  } catch {
    /* Outseta unavailable: the shared cookie is still cleared below. */
  }
  clearSharedOutsetaCookie();
}
