-- ====================================================================
-- ClinicPulse Pro — Gateway secrets move server-side
--
-- Gateway API secrets and webhook secrets used to live in
-- organization_payment_configs, readable by the browser. They now live in
-- organization_payment_secrets, encrypted (AES-256-GCM, key =
-- CONFIG_ENCRYPTION_KEY) with NO client policies: only the serverless
-- functions (service role) can read or write it.
--
-- Run after 20261221_security_rls.sql.
-- ====================================================================

CREATE TABLE IF NOT EXISTS public.organization_payment_secrets (
  owner_id TEXT NOT NULL,
  organization_type TEXT NOT NULL CHECK (organization_type IN ('hospital', 'laboratory', 'pharmacy')),
  key_secret_enc TEXT,
  webhook_secret_enc TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_id, organization_type)
);
ALTER TABLE public.organization_payment_secrets ENABLE ROW LEVEL SECURITY;
-- No policies on purpose.

-- Remove the plaintext secret columns. Any value stored there before is
-- dropped; re-enter your keys once in Settings -> Bank & Gateway.
ALTER TABLE public.organization_payment_configs DROP COLUMN IF EXISTS key_secret;
ALTER TABLE public.organization_payment_configs DROP COLUMN IF EXISTS webhook_secret;
