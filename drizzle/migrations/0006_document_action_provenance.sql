ALTER TABLE public.action_items ADD COLUMN document_id uuid REFERENCES public.documents(id) ON DELETE CASCADE;
CREATE INDEX action_items_document_id_idx ON public.action_items(document_id);
COMMENT ON COLUMN public.action_items.document_id IS 'Document that generated this action; null for historical or case-level actions.';
CREATE OR REPLACE FUNCTION public.replace_document_actions(_document_id uuid, _storage_path text, _actions jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE current_doc public.documents;
BEGIN
  SELECT * INTO current_doc FROM public.documents WHERE id = _document_id FOR UPDATE;
  IF NOT FOUND OR NOT public.can_edit_case(current_doc.case_id) THEN
    RAISE EXCEPTION 'Document is unavailable or cannot be edited';
  END IF;
  IF current_doc.storage_path IS DISTINCT FROM _storage_path THEN
    RAISE EXCEPTION 'Document was replaced during analysis. Please re-check the latest file.';
  END IF;
  DELETE FROM public.action_items WHERE document_id = _document_id;
  INSERT INTO public.action_items(case_id, document_id, title, detail, priority)
  SELECT current_doc.case_id, _document_id, title, detail, priority
  FROM (
    SELECT DISTINCT ON (lower(regexp_replace(trim(item->>'title'), '[[:space:]]+', ' ', 'g')))
      trim(item->>'title') AS title, item->>'detail' AS detail,
      CASE WHEN item->>'priority' IN ('high','medium','low') THEN item->>'priority' ELSE 'medium' END AS priority
    FROM jsonb_array_elements(_actions) AS item
    WHERE length(trim(item->>'title')) > 0
  ) AS actions;
END;
$$;
REVOKE ALL ON FUNCTION public.replace_document_actions(uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.replace_document_actions(uuid, text, jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.clear_replaced_document_actions()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF OLD.storage_path IS DISTINCT FROM NEW.storage_path THEN
    DELETE FROM public.action_items WHERE document_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER clear_replaced_document_actions AFTER UPDATE OF storage_path ON public.documents
FOR EACH ROW EXECUTE FUNCTION public.clear_replaced_document_actions();