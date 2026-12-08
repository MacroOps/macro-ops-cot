CREATE TABLE public.dual_trend_symbol_meta (
  symbol text PRIMARY KEY,
  name text,
  sub_industry text,
  name_source text,
  sub_source text,
  source_sector text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  checked_at timestamptz
);
REVOKE ALL ON public.dual_trend_symbol_meta FROM anon, authenticated;
GRANT ALL ON public.dual_trend_symbol_meta TO service_role;
ALTER TABLE public.dual_trend_symbol_meta ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.dual_trend_return_runs
  ADD COLUMN meta_missing jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN meta_mismatch jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN meta_error text;