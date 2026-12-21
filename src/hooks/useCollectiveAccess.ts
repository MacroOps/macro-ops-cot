import { useCallback, useEffect, useMemo, useState } from "react";
import { useOutseta } from "@outseta/react";
import { getOutsetaAccessToken } from "@/lib/outseta/edge";
import { planUidFromJwt } from "@/lib/outseta/plans";
import {
  applyViewAs,
  flagsFromPlan,
  hasProductAccess,
  type AccessFlags,
  type ViewAsMode,
} from "@/lib/outseta/entitlements";
import { readViewAs, writeViewAs } from "@/lib/outseta/viewAs";
import {
  SESSION_WAIT_MS,
  dropSavedSession,
  hasOutsetaEmbed,
  readSessionToken,
  resolveSessionGate,
  type SessionToken,
} from "@/lib/outseta/sessionGate";

/**
 * Whether the session is confirmed. The provider alone can stay "loading" forever when
 * Outseta rejects or removes a saved session, so this also watches the token and the clock.
 */
function useSessionGate(providerLoading: boolean) {
  const [token, setToken] = useState<SessionToken>(readSessionToken);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (!providerLoading) {
      setTimedOut(false);
      return;
    }
    const check = () => setToken(readSessionToken());
    check();
    const poll = window.setInterval(check, 400);
    const limit = window.setTimeout(() => setTimedOut(true), SESSION_WAIT_MS);
    return () => {
      window.clearInterval(poll);
      window.clearTimeout(limit);
    };
  }, [providerLoading]);

  const gate = resolveSessionGate({
    providerLoading,
    embedPresent: hasOutsetaEmbed(),
    token,
    nowMs: Date.now(),
    timedOut,
  });

  useEffect(() => {
    if (gate !== "expired") return;
    dropSavedSession();
    setToken(readSessionToken());
  }, [gate]);

  return gate;
}

export function useEntitlements() {
  const { user, isLoading: providerLoading } = useOutseta();
  const gate = useSessionGate(providerLoading);
  const fromUser = user?.Account?.CurrentSubscription?.Plan?.Uid ?? null;
  const [jwtPlan, setJwtPlan] = useState<string | null | undefined>(undefined);
  const [viewAs, setViewAsState] = useState<ViewAsMode>(readViewAs);

  useEffect(() => {
    if (!user) {
      setJwtPlan(null);
      return;
    }
    let cancelled = false;
    getOutsetaAccessToken().then((token) => {
      if (cancelled) return;
      if (!token) {
        setJwtPlan(fromUser ? undefined : null);
        return;
      }
      if (!fromUser) setJwtPlan(planUidFromJwt(token));
      else setJwtPlan(undefined);
    });
    return () => {
      cancelled = true;
    };
  }, [user, fromUser]);

  const planUid = fromUser || jwtPlan || null;
  const waitingOnJwt = !!user && !fromUser && jwtPlan === undefined;
  const realFlags: AccessFlags = useMemo(() => flagsFromPlan(planUid), [planUid]);
  const flags = applyViewAs(realFlags, realFlags.isStaff ? viewAs : "staff");

  const setViewAs = useCallback((mode: ViewAsMode) => {
    writeViewAs(mode);
    setViewAsState(mode);
  }, []);

  return {
    isLoading: gate === "loading" || (gate === "ready" && waitingOnJwt),
    /** Outseta did not answer in time (or its script is missing): show the recovery panel. */
    sessionUnconfirmed: gate === "unconfirmed",
    signedIn: !!user,
    planUid,
    hasAccess: hasProductAccess(flags),
    canViewAs: realFlags.isStaff,
    viewAs: realFlags.isStaff ? viewAs : "staff",
    setViewAs,
    ...flags,
  };
}

/** @deprecated prefer useEntitlements — kept so existing shells keep compiling */
export function useCollectiveAccess() {
  const e = useEntitlements();
  return {
    isLoading: e.isLoading,
    signedIn: e.signedIn,
    hasAccess: e.hasAccess,
    planUid: e.planUid,
  };
}
