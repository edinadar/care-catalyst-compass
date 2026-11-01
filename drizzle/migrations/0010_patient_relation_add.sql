ALTER TABLE public.cases ADD COLUMN patient_relation text;
COMMENT ON COLUMN public.cases.patient_relation IS 'Who the case is for: Self, Dependent or Caregiver, chosen in Claims Hub';