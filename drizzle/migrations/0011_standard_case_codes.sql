ALTER TABLE public.cases ADD COLUMN case_code text;
CREATE SEQUENCE public.case_code_sequence MINVALUE 1 MAXVALUE 9999 NO CYCLE;
REVOKE ALL ON SEQUENCE public.case_code_sequence FROM PUBLIC, anon, authenticated;
GRANT ALL ON SEQUENCE public.case_code_sequence TO service_role;
CREATE FUNCTION public.case_code_initials(value text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 WITH parts AS (SELECT regexp_split_to_array(trim(regexp_replace(upper(coalesce(value, '')), '[^A-Z0-9]+', ' ', 'g')), ' +') AS words)
 SELECT CASE WHEN cardinality(words) > 1 THEN left(words[1],1) || left(words[cardinality(words)],1) ELSE rpad(left(coalesce(words[1],''),2),2,'X') END FROM parts;
$$;
DO $$
DECLARE item record;
BEGIN
 FOR item IN SELECT id, patient_name, insurer FROM public.cases ORDER BY created_at, id LOOP
  UPDATE public.cases SET case_code = 'C' || public.case_code_initials(item.patient_name) || '-' || public.case_code_initials(item.insurer) || '-' || lpad(nextval('public.case_code_sequence')::text, 4, '0') WHERE id = item.id;
 END LOOP;
END $$;
ALTER TABLE public.cases ADD CONSTRAINT cases_case_code_unique UNIQUE (case_code);
ALTER TABLE public.cases ADD CONSTRAINT cases_case_code_format CHECK (case_code IS NOT NULL AND case_code ~ '^C[A-Z0-9]{2}-[A-Z0-9]{2}-[0-9]{4}$');
CREATE FUNCTION public.assign_case_code() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
  NEW.case_code := 'C' || public.case_code_initials(NEW.patient_name) || '-' || public.case_code_initials(NEW.insurer) || '-' || lpad(nextval('public.case_code_sequence')::text,4,'0');
 ELSIF NEW.case_code IS DISTINCT FROM OLD.case_code THEN
  RAISE EXCEPTION 'Case IDs cannot be changed';
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER assign_case_code BEFORE INSERT OR UPDATE ON public.cases FOR EACH ROW EXECUTE FUNCTION public.assign_case_code();
COMMENT ON COLUMN public.cases.case_code IS 'Permanent display ID: C + patient initials, insurer initials, global four-digit sequence. Internal UUID remains the relational key.';