-- ====================================================================
-- ClinicPulse Pro — Security hardening: tenant isolation (RLS)
--
-- PREREQUISITE (one-time, in dashboards):
--   1. Clerk Dashboard -> Integrations -> Supabase -> activate.
--      This makes Clerk session tokens carry  "role": "authenticated".
--   2. Supabase Dashboard -> Authentication -> Sign In / Up ->
--      Third-Party Auth -> Add provider -> Clerk (use your Clerk domain).
--
-- After this, the Clerk user id arrives in the JWT as the `sub` claim and
-- every policy below uses it:   (auth.jwt() ->> 'sub')
-- NOTE: auth.uid() is NOT used because Clerk ids (user_xxx) are not UUIDs.
--
-- Run this whole file once in the Supabase SQL editor.
-- ====================================================================

-- --------------------------------------------------------------------
-- 1. Subscription orders (server-created; clients have no access)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subscription_orders (
  order_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_email TEXT,
  clinic_name TEXT,
  plan_id TEXT NOT NULL,
  billing_frequency TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  mode TEXT NOT NULL DEFAULT 'live' CHECK (mode IN ('live', 'sandbox')),
  status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'paid')),
  payment_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_sub_orders_user ON public.subscription_orders(user_id);
ALTER TABLE public.subscription_orders ENABLE ROW LEVEL SECURITY;
-- No policies on purpose: only the service role (serverless functions) can touch it.

-- --------------------------------------------------------------------
-- 2. Subscriptions: users may READ their own row; all writes are server-only
-- --------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can read own subscription" ON public.subscriptions;
DROP POLICY IF EXISTS "Master admin full access to subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS "Service role full access" ON public.subscriptions;

CREATE POLICY "Users can read own subscription" ON public.subscriptions
  FOR SELECT TO authenticated
  USING (user_id = (auth.jwt() ->> 'sub'));

ALTER TABLE public.subscription_audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can read own subscription audit logs" ON public.subscription_audit_logs;
CREATE POLICY "Users can read own subscription audit logs" ON public.subscription_audit_logs
  FOR SELECT TO authenticated
  USING (user_id = (auth.jwt() ->> 'sub'));

-- --------------------------------------------------------------------
-- 3. Billing / GST tables: already keyed by user_id; fix the policies
--    (the old ones used auth.uid(), which errors for non-UUID Clerk ids)
-- --------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
  p TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['billing_invoices', 'billing_credit_notes', 'gst_tax_configurations', 'financial_audit_logs']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
        EXECUTE format('DROP POLICY %I ON public.%I', p, t);
      END LOOP;
      EXECUTE format(
        'CREATE POLICY owner_isolation ON public.%I FOR ALL TO authenticated
           USING (user_id = (auth.jwt() ->> ''sub''))
           WITH CHECK (user_id = (auth.jwt() ->> ''sub''))', t);
    END IF;
  END LOOP;
END $$;

-- --------------------------------------------------------------------
-- 4. Operational tables that had USING (true): add an owner column that
--    defaults to the caller's Clerk id, then isolate by it.
--    Tables defined outside this repo (invoices, medicines, lab_reports)
--    are handled too if they exist.
-- --------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
  p TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'payment_transactions', 'organization_payment_configs',
    'procurement_suppliers', 'procurement_requisitions', 'procurement_rfqs',
    'procurement_purchase_orders', 'procurement_grns', 'procurement_invoices',
    'procurement_returns',
    'invoices', 'medicines', 'lab_reports'
  ]
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS owner_id TEXT DEFAULT (auth.jwt() ->> ''sub'')', t);
      EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (owner_id)', 'idx_' || t || '_owner', t);
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
        EXECUTE format('DROP POLICY %I ON public.%I', p, t);
      END LOOP;
      EXECUTE format(
        'CREATE POLICY owner_isolation ON public.%I FOR ALL TO authenticated
           USING (owner_id = (auth.jwt() ->> ''sub''))
           WITH CHECK (owner_id = (auth.jwt() ->> ''sub''))', t);
    END IF;
  END LOOP;
END $$;

-- Payment configs were globally unique per org type; make that per tenant.
ALTER TABLE public.organization_payment_configs
  DROP CONSTRAINT IF EXISTS organization_payment_configs_organization_type_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_configs_owner_org
  ON public.organization_payment_configs (owner_id, organization_type);

-- --------------------------------------------------------------------
-- 5. EXISTING DATA
-- Rows created before this migration have owner_id = NULL and are hidden
-- from everyone (safe default). Assign them to the right Clerk user, e.g.:
--
--   UPDATE public.invoices SET owner_id = 'user_XXXXXXXX' WHERE owner_id IS NULL;
--   (repeat for each table in section 4)
--
-- Clerk user ids are visible in Clerk Dashboard -> Users.
-- --------------------------------------------------------------------
