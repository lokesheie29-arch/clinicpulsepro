-- ====================================================================
-- ClinicPulse Pro — Core operational tables (invoices, medicines, lab_reports)
--
-- These tables were created by hand in the Supabase dashboard and never
-- existed in the repo. This file records them so a fresh project can be
-- rebuilt from the repo. Columns are inferred from the application code
-- (src/context/AppStateContext.tsx).
--
-- Safe on an existing database: every statement is IF NOT EXISTS, so tables
-- you already have are left untouched. Run BEFORE 20261221_security_rls.sql.
-- ====================================================================

CREATE TABLE IF NOT EXISTS public.invoices (
  id TEXT PRIMARY KEY,
  patient_name TEXT NOT NULL,
  patient_phone TEXT,
  patient_age INTEGER,
  patient_gender TEXT,
  doctor_id TEXT,
  consultation_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
  prescription_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  lab_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  sub_total NUMERIC(12, 2) NOT NULL DEFAULT 0,
  cgst NUMERIC(12, 2) NOT NULL DEFAULT 0,
  sgst NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  owner_id TEXT DEFAULT (auth.jwt() ->> 'sub')
);

CREATE TABLE IF NOT EXISTS public.medicines (
  id TEXT PRIMARY KEY,
  generic_name TEXT NOT NULL,
  brand_name TEXT NOT NULL,
  batch_no TEXT,
  hsn TEXT,
  cost_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  selling_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 12,
  stock INTEGER NOT NULL DEFAULT 0,
  expiry_date TEXT,
  category TEXT,
  owner_id TEXT DEFAULT (auth.jwt() ->> 'sub')
);

CREATE TABLE IF NOT EXISTS public.lab_reports (
  id TEXT PRIMARY KEY,
  patient JSONB NOT NULL,
  doctor_id TEXT,
  tests JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'Pending',
  date TEXT NOT NULL,
  owner_id TEXT DEFAULT (auth.jwt() ->> 'sub')
);

CREATE INDEX IF NOT EXISTS idx_invoices_created ON public.invoices(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lab_reports_date ON public.lab_reports(date DESC);
