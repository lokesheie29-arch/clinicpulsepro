-- Admin-editable subscription prices (base price, before 18% GST). Rows here
-- override the defaults in api/_lib/plans.ts. No client policies: only the
-- serverless functions (service role) read or write it.
CREATE TABLE IF NOT EXISTS public.plan_prices (
  plan_id TEXT PRIMARY KEY,
  monthly INTEGER NOT NULL CHECK (monthly BETWEEN 1 AND 1000000),
  quarterly INTEGER NOT NULL CHECK (quarterly BETWEEN 1 AND 3000000),
  annual INTEGER NOT NULL CHECK (annual BETWEEN 1 AND 12000000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by TEXT
);
ALTER TABLE public.plan_prices ENABLE ROW LEVEL SECURITY;
