-- Short manufacturer name / code, printed in the MFR column of the pharmacy bill.
ALTER TABLE public.medicines ADD COLUMN IF NOT EXISTS manufacturer TEXT;
