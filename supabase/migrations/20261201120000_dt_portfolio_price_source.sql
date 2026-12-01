-- DT Portfolio: record where each saved close came from. Rows fetched from the Macro Ops API
-- keep the default 'api'; closes taken from Yahoo for symbols the API does not carry say 'yahoo'.
-- Service-role only, same as the rest of dt_portfolio_prices.

ALTER TABLE public.dt_portfolio_prices
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'api';
