-- DT Portfolio: saved closes for the symbols Dean's portfolio holds.
-- Service-role only (RLS on, no policies): pages read through the dt-portfolio-read edge
-- function, which checks the Outseta plan. dt-portfolio-read refreshes these from the
-- Macro Ops API (/v1/prices, split_adjusted) when they are more than 6 hours old.

CREATE TABLE IF NOT EXISTS public.dt_portfolio_prices (
  symbol     text        NOT NULL,
  as_of      date        NOT NULL,
  close      numeric     NOT NULL CHECK (close > 0),
  fetched_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (symbol, as_of)
);

CREATE INDEX IF NOT EXISTS idx_dt_portfolio_prices_as_of
  ON public.dt_portfolio_prices (as_of);

-- One row (id = 1): when prices were last refreshed, so concurrent page loads start
-- at most one refresh.
CREATE TABLE IF NOT EXISTS public.dt_portfolio_price_state (
  id              int         PRIMARY KEY CHECK (id = 1),
  last_refresh_at timestamptz,
  last_error      text
);

INSERT INTO public.dt_portfolio_price_state (id) VALUES (1)
  ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.dt_portfolio_prices      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dt_portfolio_price_state ENABLE ROW LEVEL SECURITY;
