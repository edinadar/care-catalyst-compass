ALTER TABLE public.cases ADD COLUMN patient_email text;
COMMENT ON COLUMN public.cases.patient_email IS 'Email id of the patient, entered in Claims Hub';