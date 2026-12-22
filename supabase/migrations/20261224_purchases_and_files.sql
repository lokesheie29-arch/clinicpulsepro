-- ClinicPulse Pro: purchase records (pharmacy / lab) and private file storage.
-- Every row belongs to one shop (owner_id = Clerk user id from the JWT `sub` claim).

CREATE TABLE IF NOT EXISTS public.purchase_bills (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT (auth.jwt() ->> 'sub'),
  supplier_name TEXT NOT NULL,
  supplier_gstin TEXT,
  supplier_dl_no TEXT,
  bill_no TEXT NOT NULL,
  bill_date DATE NOT NULL,
  due_date DATE,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  sub_total NUMERIC(14,2) NOT NULL DEFAULT 0,
  gst_total NUMERIC(14,2) NOT NULL DEFAULT 0,
  round_off NUMERIC(8,2) NOT NULL DEFAULT 0,
  grand_total NUMERIC(14,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid','partial','paid')),
  attachment_path TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_id, supplier_name, bill_no)
);
CREATE INDEX IF NOT EXISTS idx_purchase_bills_owner ON public.purchase_bills(owner_id, bill_date DESC);

CREATE TABLE IF NOT EXISTS public.purchase_payments (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT (auth.jwt() ->> 'sub'),
  bill_id TEXT NOT NULL REFERENCES public.purchase_bills(id) ON DELETE CASCADE,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  mode TEXT NOT NULL DEFAULT 'cash',
  paid_on DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_purchase_payments_bill ON public.purchase_payments(bill_id);

CREATE TABLE IF NOT EXISTS public.supplier_returns (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT (auth.jwt() ->> 'sub'),
  supplier_name TEXT NOT NULL,
  return_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reason TEXT NOT NULL DEFAULT 'expired' CHECK (reason IN ('expired','near_expiry','damaged','other')),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_value NUMERIC(14,2) NOT NULL DEFAULT 0,
  credit_note_no TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_supplier_returns_owner ON public.supplier_returns(owner_id, return_date DESC);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['purchase_bills','purchase_payments','supplier_returns'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "owner_all" ON public.%I', t);
    EXECUTE format($p$CREATE POLICY "owner_all" ON public.%I FOR ALL TO authenticated
      USING (owner_id = (auth.jwt() ->> 'sub'))
      WITH CHECK (owner_id = (auth.jwt() ->> 'sub'))$p$, t);
  END LOOP;
END $$;

-- Private bucket for supplier bill copies and saved sales-invoice PDFs.
-- Files live under  <clerk user id>/<kind>/<name>  and only that user can touch them.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('shop-documents', 'shop-documents', false, 10485760,
        ARRAY['application/pdf','image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = false, file_size_limit = 10485760,
      allowed_mime_types = ARRAY['application/pdf','image/jpeg','image/png','image/webp'];

DROP POLICY IF EXISTS "shop_docs_select" ON storage.objects;
DROP POLICY IF EXISTS "shop_docs_insert" ON storage.objects;
DROP POLICY IF EXISTS "shop_docs_update" ON storage.objects;
DROP POLICY IF EXISTS "shop_docs_delete" ON storage.objects;
CREATE POLICY "shop_docs_select" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'shop-documents' AND (storage.foldername(name))[1] = (auth.jwt() ->> 'sub'));
CREATE POLICY "shop_docs_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'shop-documents' AND (storage.foldername(name))[1] = (auth.jwt() ->> 'sub'));
CREATE POLICY "shop_docs_update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'shop-documents' AND (storage.foldername(name))[1] = (auth.jwt() ->> 'sub'))
  WITH CHECK (bucket_id = 'shop-documents' AND (storage.foldername(name))[1] = (auth.jwt() ->> 'sub'));
CREATE POLICY "shop_docs_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'shop-documents' AND (storage.foldername(name))[1] = (auth.jwt() ->> 'sub'));
