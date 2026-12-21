# Stuck full-screen loader after a long absence

Nothing has been changed. This is the diagnosis and the proposed fix.

## Summary

The loader is shown while the app waits for Outseta to say who the user is. When the saved session is no longer accepted by Outseta, Outseta's script deliberately keeps that question open until the next login instead of answering "nobody". The app has no time limit on the wait, so the loader never ends.

I reproduced this in a test browser against the running app with a stand-in for an old session (not a real member's):

| Saved session | Outseta's answer | Screen after 15 s | After a page reload |
|---|---|---|---|
| None | none needed | Log in prompt | Log in prompt |
| Past its expiry date | profile: 401 | Loader, stuck | Log in prompt |
| Not past its date, but cancelled by Outseta | validate-token: 401, profile: 401 | Loader, stuck | Log in prompt |

In one earlier run the expired session went straight to the log in prompt, so it depends on timing (see condition 2).

## 1. Conditions that keep the loader forever

`AppShell` shows the loader while `useEntitlements().isLoading` is true. That is `isLoading` from `@outseta/react`'s `OutsetaProvider`, or `waitingOnJwt`.

1. **Session rejected by Outseta (401) — confirmed.** The provider reads the token cookie, finds one, and awaits `Outseta.getUser()`. Outseta's script calls `/api/v1/profile`; on 401 it deletes the token and returns a promise that only settles on the next `setAccessToken` (the next login). The provider only leaves "loading" when that promise settles, so it never does. A later login in the same tab does settle it, which matches "fixed after signing in again".
2. **Token removed while the provider is checking — same hang.** Outseta's own `nocode` module also checks the token on page load and deletes it when it is past its date or fails validation. If that lands between the provider's "is there a token" and its `getUser()` call, `getUser()` starts with no token and waits for the next login. If it lands earlier, the user correctly gets the log in prompt. This is why the problem is intermittent.
3. **Outseta's script missing when the app starts.** If `outseta.min.js` is blocked or fails to load (ad blocker, network, CDN), the provider returns early and never retries. Loader forever, on every reload.
4. **Profile request that never completes.** The request has no time limit, and Outseta queues `getUser` calls (one at a time, 5 s apart). A hanging connection keeps the loader up for as long as it hangs.

Not a cause:

- `getOutsetaAccessToken` / `waitingOnJwt`: Outseta's `getAccessToken()` only reads the cookie and returns at once, and our wrapper catches errors, so it cannot hang.
- Other failures of the profile call (500, offline) are rejected, the provider treats the user as signed out, and the log in prompt appears.
- `clearSharedOutsetaCookie` only runs on sign-out.

Why a stale cookie exists at all: with `tokenStorage: "cookie"` the token cookie is saved for 365 days on `foundationmacro.com`, far longer than the session inside it stays valid, and `getAccessToken()` returns it without checking its date.

## 2. Most likely after a long idle period

Condition 1 (with 2 as its variant): the year-long cookie is still there, the session inside it has expired or been replaced, Outseta answers 401, and the app waits for a login that the loader screen gives no way to start.

## 3. Proposed change

Scope: `src/hooks/useCollectiveAccess.ts`, a small helper in `src/lib/outseta/`, `AppShell`, and tests. No change to Outseta settings, plans, access rules or `index.html`.

1. **Treat "no token" as signed out, whatever the provider says.** While the provider is still loading, watch the token (Outseta's `setAccessToken` / `accessToken.expired` / `logout` events plus a direct read). As soon as there is no token, stop loading and show the existing "Log in to continue" prompt. This covers conditions 1 and 2.
2. **Check the token's date before waiting.** If the cookie's session is already past its expiry, clear the shared cookie and go straight to the log in prompt without waiting for Outseta.
3. **Hard time limit on the loader (about 10 seconds).** If the session is still unknown after that, replace the loader with a short panel: "We couldn't confirm your session" with "Log in" and "Reload". "Log in" clears the shared cookie first. This covers conditions 3 and 4, and anything not foreseen.
4. **After login, carry on normally.** A login in the same tab already delivers the user to the provider; the new state yields to it so the member lands on their page without a reload.
5. **Tests** for the decision rule: no token → signed out; expired token → signed out and cookie cleared; valid token still pending → loading until the limit, then the recovery panel; user arrives → normal access. Plus a browser check repeating the three cases in the table.

## Not verified

- I did not see this on app.foundationmacro.com with a real member's expired session, and I don't know how long Outseta keeps a session valid.
- In my test a reload after the hang showed the log in prompt. Your team members needed to sign out first, which suggests their cookie was not removed. One possible reason is a second copy of the cookie saved under a different domain that Outseta's script does not delete; I can't confirm that from here. If it happens again, the browser's cookie list for the site (name `Outseta.nocode.accessToken`, and its Domain column) would settle it. Step 3 above gets the user out either way.

## Technical details

- `node_modules/@outseta/react/src/components/OutsetaProvider.tsx`: `checkAuth` → `getAccessToken()` → `updateUser()` → `await outseta.getUser()`; `setStatus("ready")` only in `finally`.
- `cdn.outseta.com/outseta.min.js` `getUser`: default `wait: true`; on 401 runs `setAccessToken(null)` and returns `new Promise` resolved only inside `on("setAccessToken", token => token && …)`. With `wait: false` it resolves `null`, but the provider does not pass that option.
- `nocode.loadUser`: `exp < now` → `setAccessToken(null)` and `accessToken.expired`; otherwise `/api/v1/nocode/validate-token` (401 → clear, 498 → reissue).
- Cookie storage: `expires: 365`, `path: /`, domain = registrable domain.
