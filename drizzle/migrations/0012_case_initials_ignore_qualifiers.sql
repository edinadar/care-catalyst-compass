CREATE OR REPLACE FUNCTION public.case_code_initials(value text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 WITH parts AS (SELECT regexp_split_to_array(trim(regexp_replace(upper(regexp_replace(coalesce(value,''), '\([^)]*\)', '', 'g')), '[^A-Z0-9]+', ' ', 'g')), ' +') AS words)
 SELECT CASE WHEN cardinality(words) > 1 THEN left(words[1],1) || left(words[cardinality(words)],1) ELSE rpad(left(coalesce(words[1],''),2),2,'X') END FROM parts;
$$;
ALTER TABLE public.cases DISABLE TRIGGER assign_case_code;
UPDATE public.cases SET case_code = 'C' || public.case_code_initials(patient_name) || '-' || public.case_code_initials(insurer) || '-' || right(case_code,4) WHERE case_code IS NOT NULL;
ALTER TABLE public.cases ENABLE TRIGGER assign_case_code;
DO $$ BEGIN
 IF public.case_code_initials('Rahul Sharma (fictional)') <> 'RS' THEN RAISE EXCEPTION 'Patient initials must exclude sample qualifiers'; END IF;
 IF public.case_code_initials('ICICI Lombard') <> 'IL' THEN RAISE EXCEPTION 'Insurer initials must be IL'; END IF;
 IF public.case_code_initials('HDFC ERGO (group policies only)') <> 'HE' THEN RAISE EXCEPTION 'Insurer initials must exclude coverage qualifiers'; END IF;
END $$;