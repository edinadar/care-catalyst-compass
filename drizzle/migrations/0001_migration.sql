drop policy "view cases" on public.cases;
create policy "view cases" on public.cases for select to authenticated using (
  patient_user_id = auth.uid() or assigned_reviewer_id = auth.uid() or is_demo or public.has_role(auth.uid(),'admin')
);
drop policy "edit cases" on public.cases;
create policy "edit cases" on public.cases for update to authenticated using (
  (patient_user_id = auth.uid() and not is_demo) or assigned_reviewer_id = auth.uid() or public.has_role(auth.uid(),'admin')
);