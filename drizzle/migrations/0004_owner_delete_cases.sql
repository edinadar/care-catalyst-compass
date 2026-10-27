-- Allow patients to delete their own cases (admins already can via "admin delete cases").
-- Child rows (documents, validation_results, action_items, reviewer_notes, activity_log)
-- cascade on delete; storage files are removed by the app before deleting the case.
create policy "owner delete cases" on public.cases for delete to authenticated
  using (patient_user_id = auth.uid() and is_demo = false);