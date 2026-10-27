CREATE TABLE public.coverage_tpas (name text PRIMARY KEY);
GRANT SELECT ON public.coverage_tpas TO authenticated;
GRANT ALL ON public.coverage_tpas TO service_role;
ALTER TABLE public.coverage_tpas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read coverage tpas" ON public.coverage_tpas FOR SELECT TO authenticated USING (true);
CREATE TABLE public.coverage_insurers (name text PRIMARY KEY);
GRANT SELECT ON public.coverage_insurers TO authenticated;
GRANT ALL ON public.coverage_insurers TO service_role;
ALTER TABLE public.coverage_insurers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read coverage insurers" ON public.coverage_insurers FOR SELECT TO authenticated USING (true);
CREATE TABLE public.coverage_procedures (code text PRIMARY KEY, name text NOT NULL UNIQUE);
GRANT SELECT ON public.coverage_procedures TO authenticated;
GRANT ALL ON public.coverage_procedures TO service_role;
ALTER TABLE public.coverage_procedures ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read coverage procedures" ON public.coverage_procedures FOR SELECT TO authenticated USING (true);
CREATE TABLE public.coverage_mappings (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tpa text NOT NULL REFERENCES public.coverage_tpas(name), insurer text NOT NULL REFERENCES public.coverage_insurers(name), procedure_code text NOT NULL REFERENCES public.coverage_procedures(code), maximum_amount numeric NOT NULL, care_type text NOT NULL, waiting_period text NOT NULL, UNIQUE(tpa, insurer, procedure_code));
GRANT SELECT ON public.coverage_mappings TO authenticated;
GRANT ALL ON public.coverage_mappings TO service_role;
ALTER TABLE public.coverage_mappings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read coverage mappings" ON public.coverage_mappings FOR SELECT TO authenticated USING (true);
CREATE TABLE public.coverage_sources (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), mapping_id uuid NOT NULL REFERENCES public.coverage_mappings(id), source_file text NOT NULL, source_sheet text NOT NULL, source_row integer NOT NULL, original_insurer_cell text NOT NULL, source_note text NOT NULL, UNIQUE(mapping_id, source_file, source_sheet, source_row));
GRANT SELECT ON public.coverage_sources TO authenticated;
GRANT ALL ON public.coverage_sources TO service_role;
ALTER TABLE public.coverage_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read coverage sources" ON public.coverage_sources FOR SELECT TO authenticated USING (true);
CREATE FUNCTION public.validate_case_coverage() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF TG_OP = 'UPDATE' THEN
  IF NEW.tpa IS NOT DISTINCT FROM OLD.tpa AND NEW.insurer IS NOT DISTINCT FROM OLD.insurer AND NEW.procedure_name IS NOT DISTINCT FROM OLD.procedure_name AND NEW.status IS NOT DISTINCT FROM OLD.status AND NOT (NEW.needs_human_review AND NOT OLD.needs_human_review) AND NEW.readiness_score <= OLD.readiness_score THEN
   RETURN NEW;
  END IF;
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.coverage_mappings m JOIN public.coverage_procedures p ON p.code = m.procedure_code WHERE m.tpa = NEW.tpa AND m.insurer = NEW.insurer AND p.name = NEW.procedure_name) THEN
  RAISE EXCEPTION 'Unsupported selection: this TPA, insurer and procedure combination is not listed in the uploaded coverage file. Select a listed combination before requesting a claim or review.' USING ERRCODE = '23514';
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER validate_case_coverage BEFORE INSERT OR UPDATE ON public.cases FOR EACH ROW EXECUTE FUNCTION public.validate_case_coverage();
COMMENT ON TABLE public.coverage_mappings IS 'Exact sample mappings from TPA_Insurer_Procedure_Coverage_Table.xlsx; qualifiers are retained as distinct insurer labels. No real coverage or approval guarantee.';