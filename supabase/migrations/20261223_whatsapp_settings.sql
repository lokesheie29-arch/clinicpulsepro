-- Per-facility WhatsApp Business Cloud API connection (optional).
-- The access token is stored AES-256-GCM encrypted; no client policies on purpose:
-- only the serverless functions (service role) can read or write it.
CREATE TABLE IF NOT EXISTS public.whatsapp_settings (
  owner_id TEXT PRIMARY KEY,
  phone_number_id TEXT NOT NULL,
  display_phone TEXT,
  access_token_enc TEXT NOT NULL,
  template_name TEXT NOT NULL DEFAULT 'bill_pdf',
  template_lang TEXT NOT NULL DEFAULT 'en',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.whatsapp_settings ENABLE ROW LEVEL SECURITY;
