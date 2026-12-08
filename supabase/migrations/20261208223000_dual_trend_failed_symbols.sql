-- Dual Trend daily job: symbols whose price lookup kept failing in this run, as
-- [{ "symbol": "...", "error": "..." }]. Nothing is saved for them that day, so pages keep their
-- last valid return. Service-role only, same as the rest of dual_trend_return_runs.

ALTER TABLE public.dual_trend_return_runs
  ADD COLUMN IF NOT EXISTS failed_symbols jsonb NOT NULL DEFAULT '[]'::jsonb;
