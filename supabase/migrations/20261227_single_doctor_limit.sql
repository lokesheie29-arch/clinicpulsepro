-- Enforces the Single Doctor plan on the server: a hospital on the paid hospital_single plan can list at most 1 doctor.
-- (The app screen shows the same limit; this stops it being bypassed by writing to the table directly.)
CREATE OR REPLACE FUNCTION public.enforce_single_doctor_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  doctor_count integer;
  is_single boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.subscriptions s
    WHERE s.user_id = NEW.owner_id
      AND s.org_type = 'hospital'
      AND s.plan_id = 'hospital_single'
      AND s.status = 'active'
  ) INTO is_single;

  IF NOT is_single THEN
    RETURN NEW;
  END IF;

  SELECT count(*) INTO doctor_count
  FROM jsonb_array_elements(COALESCE(NEW.staff, '[]'::jsonb)) AS m
  WHERE m ->> 'role' IN ('Doctor', 'Consulting Doctor', 'Prescribing Doctor', 'Referring Doctor', 'Pathologist');

  IF doctor_count > 1 THEN
    RAISE EXCEPTION 'The Single Doctor plan allows 1 doctor. Upgrade to the Multiple Doctors plan to add more.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_single_doctor_limit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS single_doctor_limit ON public.business_profiles;
CREATE TRIGGER single_doctor_limit
  BEFORE INSERT OR UPDATE OF staff ON public.business_profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_doctor_limit();
