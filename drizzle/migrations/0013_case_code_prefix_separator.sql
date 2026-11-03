ALTER TABLE public.cases DROP CONSTRAINT cases_case_code_format;
ALTER TABLE public.cases DISABLE TRIGGER assign_case_code;
UPDATE public.cases SET case_code = 'C-' || substring(case_code FROM 2) WHERE case_code ~ '^C[A-Z0-9]{2}-[A-Z0-9]{2}-[0-9]{4}$';
ALTER TABLE public.cases ENABLE TRIGGER assign_case_code;
ALTER TABLE public.cases ADD CONSTRAINT cases_case_code_format CHECK (case_code IS NOT NULL AND case_code ~ '^C-[A-Z0-9]{2}-[A-Z0-9]{2}-[0-9]{4}$');
CREATE OR REPLACE FUNCTION public.assign_case_code() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
  NEW.case_code := 'C-' || public.case_code_initials(NEW.patient_name) || '-' || public.case_code_initials(NEW.insurer) || '-' || lpad(nextval('public.case_code_sequence')::text,4,'0');
 ELSIF NEW.case_code IS DISTINCT FROM OLD.case_code THEN
  RAISE EXCEPTION 'Case IDs cannot be changed';
 END IF;
 RETURN NEW;
END;
$$;
COMMENT ON COLUMN public.cases.case_code IS 'Permanent display ID: C- followed by patient initials, insurer initials and a global four-digit sequence. Internal UUID remains the relational key.';