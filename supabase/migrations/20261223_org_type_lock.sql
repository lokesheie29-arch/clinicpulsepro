-- A business type (hospital / laboratory / pharmacy) is chosen once at registration
-- and then locked. Only the server (or an admin) can change it.
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS org_type_locked BOOLEAN NOT NULL DEFAULT FALSE;
