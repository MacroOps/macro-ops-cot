# DT Portfolio: revoke public SELECT, then read-only price check

## 1. Migration (build mode, now)
- Create `supabase/migrations/<UTC timestamp>_dt_portfolio_revoke_public_select.sql` containing exactly:
  ```sql
  REVOKE SELECT ON public.dt_portfolio_prices FROM anon, authenticated;
  REVOKE SELECT ON public.dt_portfolio_price_state FROM anon, authenticated;
  ```
- Apply the same SQL byte-for-byte through the migration tool so it is mirrored into `drizzle/migrations` (next index after 0019), as with 0018 and 0019.
- No RLS change, no policies added or removed, no grants to service_role touched.
- Verify with read-only queries:
  - `has_table_privilege` for anon and authenticated (SELECT = false) and service_role (still true) on both tables.
  - RLS still enabled, policy count still 0 on both tables.
- Report the migration result and those checks.

## 2. Read-only check (only after 09:30 UTC, December 1, 2026)
- Do not call `dt-portfolio-read`.
- Nothing runs after a turn ends, so this read happens in the first turn you send after 09:30 UTC. If asked earlier, I will say it is too early and not run it.
- Queries, results reported as returned:
  - a. `SELECT last_refresh_at, last_error FROM public.dt_portfolio_price_state WHERE id = 1;`
  - b. Newest 3 rows each for SPYM and HNGE: `symbol, as_of, close, source` from `public.dt_portfolio_prices`, ordered by `as_of DESC` per symbol.

## Out of scope
- Other functions, Outseta settings, uncommitted files, data writes, secret values.
- The `dt-portfolio-read` call waits for your separate request.
