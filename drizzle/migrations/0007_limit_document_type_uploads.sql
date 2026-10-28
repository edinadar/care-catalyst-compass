CREATE OR REPLACE FUNCTION public.enforce_document_upload_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  saved_count integer;
BEGIN
  IF nullif(NEW.storage_path, '') IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.case_id = OLD.case_id AND NEW.doc_type = OLD.doc_type
      AND nullif(OLD.storage_path, '') IS NOT NULL THEN
      RETURN NEW;
    END IF;
  END IF;
  PERFORM id FROM public.cases WHERE id = NEW.case_id FOR UPDATE;
  SELECT count(*) INTO saved_count FROM public.documents
    WHERE case_id = NEW.case_id AND doc_type = NEW.doc_type
      AND nullif(storage_path, '') IS NOT NULL AND id <> NEW.id;
  IF saved_count >= 5 THEN
    RAISE EXCEPTION 'Maximum 5 files per document type. Re-upload an existing file or delete one before adding another.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_document_upload_limit() FROM PUBLIC;
CREATE TRIGGER documents_upload_limit
BEFORE INSERT OR UPDATE OF case_id, doc_type, storage_path ON public.documents
FOR EACH ROW EXECUTE FUNCTION public.enforce_document_upload_limit();