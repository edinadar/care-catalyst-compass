-- Let case owners add notes/updates on their own non-demo cases (reviewers and admins already can).
create policy "owners write notes" on public.reviewer_notes for insert to authenticated
  with check (
    reviewer_id = auth.uid()
    and exists (
      select 1 from public.cases c
      where c.id = reviewer_notes.case_id
        and c.patient_user_id = auth.uid()
        and c.is_demo = false
    )
  );