-- One row per shop: the business details printed on invoices (GSTIN, licences, address, contact) and the staff list.
CREATE TABLE IF NOT EXISTS public.business_profiles (
  owner_id TEXT PRIMARY KEY DEFAULT (auth.jwt() ->> 'sub'),
  profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  staff JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.business_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "owner_all" ON public.business_profiles;
CREATE POLICY "owner_all" ON public.business_profiles FOR ALL TO authenticated
  USING (owner_id = (auth.jwt() ->> 'sub'))
  WITH CHECK (owner_id = (auth.jwt() ->> 'sub'));
