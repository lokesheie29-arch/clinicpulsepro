-- Half-yearly (6 month) price; NULL means "derive 15% off the monthly price".
ALTER TABLE public.plan_prices
  ADD COLUMN IF NOT EXISTS half_yearly INTEGER CHECK (half_yearly BETWEEN 1 AND 6000000);
