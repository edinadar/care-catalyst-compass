-- Roles
create type public.app_role as enum ('admin','reviewer','patient');
create type public.doc_status as enum ('present','missing','needs_attention','unclear');
create type public.case_status as enum ('draft','documents_pending','ready_for_review','under_review','needs_info','review_complete');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "own profile or admin read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'reviewer'));
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid());
create policy "read own roles or admin" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "admin manage roles insert" on public.user_roles for insert to authenticated
  with check (public.has_role(auth.uid(),'admin'));
create policy "admin manage roles delete" on public.user_roles for delete to authenticated
  using (public.has_role(auth.uid(),'admin'));

-- New users: profile + patient role; very first user also becomes admin
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), new.email);
  insert into public.user_roles (user_id, role) values (new.id, 'patient');
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Checklists
create table public.checklists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  scope_type text not null check (scope_type in ('hospital','insurer','tpa')),
  entity_name text not null,
  source text not null,
  source_date date not null,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  checklist_id uuid not null references public.checklists(id) on delete cascade,
  doc_type text not null,
  label text not null,
  guidance text,
  required boolean not null default true,
  sort_order int not null default 0
);
grant select, insert, update, delete on public.checklists, public.checklist_items to authenticated;
grant all on public.checklists, public.checklist_items to service_role;
alter table public.checklists enable row level security;
alter table public.checklist_items enable row level security;
create policy "read checklists" on public.checklists for select to authenticated using (true);
create policy "admin write checklists" on public.checklists for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "read checklist items" on public.checklist_items for select to authenticated using (true);
create policy "admin write checklist items" on public.checklist_items for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- Cases
create table public.cases (
  id uuid primary key default gen_random_uuid(),
  patient_user_id uuid,
  patient_name text not null,
  hospital text not null,
  insurer text not null,
  tpa text,
  policy_number text,
  admission_date date,
  procedure_name text,
  estimated_cost numeric,
  status public.case_status not null default 'documents_pending',
  readiness_score int not null default 0,
  needs_human_review boolean not null default false,
  assigned_reviewer_id uuid,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.cases to authenticated;
grant all on public.cases to service_role;
alter table public.cases enable row level security;

create or replace function public.can_view_case(_case_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.cases c where c.id = _case_id and (
      c.patient_user_id = auth.uid()
      or c.assigned_reviewer_id = auth.uid()
      or c.is_demo
      or public.has_role(auth.uid(),'admin')
    )
  )
$$;
create or replace function public.can_edit_case(_case_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.cases c where c.id = _case_id and (
      (c.patient_user_id = auth.uid() and not c.is_demo)
      or c.assigned_reviewer_id = auth.uid()
      or public.has_role(auth.uid(),'admin')
    )
  )
$$;

create policy "view cases" on public.cases for select to authenticated using (public.can_view_case(id));
create policy "patients create own" on public.cases for insert to authenticated
  with check (patient_user_id = auth.uid() and is_demo = false and assigned_reviewer_id is null
              or public.has_role(auth.uid(),'admin'));
create policy "edit cases" on public.cases for update to authenticated using (public.can_edit_case(id));
create policy "admin delete cases" on public.cases for delete to authenticated using (public.has_role(auth.uid(),'admin'));

-- Patients cannot reassign reviewers or change review status
create or replace function public.guard_case_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.has_role(auth.uid(),'admin') then new.updated_at := now(); return new; end if;
  if new.assigned_reviewer_id is distinct from old.assigned_reviewer_id
     or new.patient_user_id is distinct from old.patient_user_id
     or new.is_demo is distinct from old.is_demo then
    raise exception 'Only admins can change case ownership or reviewer assignment';
  end if;
  if old.assigned_reviewer_id is distinct from auth.uid()
     and new.status in ('under_review','review_complete','needs_info')
     and new.status is distinct from old.status then
    raise exception 'Only the assigned reviewer can set review status';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger cases_guard before update on public.cases for each row execute function public.guard_case_update();

-- Documents
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  doc_type text not null,
  file_name text,
  storage_path text,
  mime_type text,
  size_bytes int,
  status public.doc_status not null default 'unclear',
  ai_summary text,
  uploaded_by uuid,
  created_at timestamptz not null default now()
);
create table public.validation_results (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  document_id uuid references public.documents(id) on delete set null,
  doc_type text not null,
  status public.doc_status not null,
  issue text,
  explanation text,
  source text not null default 'rule' check (source in ('ai','rule','demo','reviewer')),
  confidence numeric,
  created_at timestamptz not null default now()
);
create table public.action_items (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  title text not null,
  detail text,
  priority text not null default 'medium' check (priority in ('high','medium','low')),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.reviewer_notes (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  reviewer_id uuid,
  reviewer_name text,
  note text not null,
  status_set public.case_status,
  created_at timestamptz not null default now()
);
create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  actor_id uuid,
  kind text not null check (kind in ('upload','validation','review','case')),
  message text not null,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.documents, public.validation_results, public.action_items, public.reviewer_notes, public.activity_log to authenticated;
grant all on public.documents, public.validation_results, public.action_items, public.reviewer_notes, public.activity_log to service_role;
alter table public.documents enable row level security;
alter table public.validation_results enable row level security;
alter table public.action_items enable row level security;
alter table public.reviewer_notes enable row level security;
alter table public.activity_log enable row level security;

create policy "view docs" on public.documents for select to authenticated using (public.can_view_case(case_id));
create policy "write docs" on public.documents for insert to authenticated with check (public.can_edit_case(case_id));
create policy "update docs" on public.documents for update to authenticated using (public.can_edit_case(case_id));
create policy "delete docs" on public.documents for delete to authenticated using (public.can_edit_case(case_id));

create policy "view vr" on public.validation_results for select to authenticated using (public.can_view_case(case_id));
create policy "write vr" on public.validation_results for insert to authenticated with check (public.can_edit_case(case_id));
create policy "delete vr" on public.validation_results for delete to authenticated using (public.can_edit_case(case_id));

create policy "view ai" on public.action_items for select to authenticated using (public.can_view_case(case_id));
create policy "write ai" on public.action_items for insert to authenticated with check (public.can_edit_case(case_id));
create policy "update ai" on public.action_items for update to authenticated using (public.can_edit_case(case_id));
create policy "delete ai" on public.action_items for delete to authenticated using (public.can_edit_case(case_id));

create policy "view notes" on public.reviewer_notes for select to authenticated using (public.can_view_case(case_id));
create policy "reviewers write notes" on public.reviewer_notes for insert to authenticated
  with check (reviewer_id = auth.uid() and (public.has_role(auth.uid(),'admin')
    or exists (select 1 from public.cases c where c.id = case_id and c.assigned_reviewer_id = auth.uid())));

create policy "view activity" on public.activity_log for select to authenticated using (public.can_view_case(case_id));
create policy "write activity" on public.activity_log for insert to authenticated
  with check (actor_id = auth.uid() and public.can_edit_case(case_id));

-- Private storage: path = <case_id>/<file>
create policy "case docs read" on storage.objects for select to authenticated
  using (bucket_id = 'case-documents' and public.can_view_case(((storage.foldername(name))[1])::uuid));
create policy "case docs upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'case-documents' and public.can_edit_case(((storage.foldername(name))[1])::uuid));
create policy "case docs delete" on storage.objects for delete to authenticated
  using (bucket_id = 'case-documents' and public.can_edit_case(((storage.foldername(name))[1])::uuid));

-- ===== Demo seed data (fictional) =====
insert into public.checklists (id, name, scope_type, entity_name, source, source_date) values
 ('11111111-0000-0000-0000-000000000001','Max Healthcare cashless admission checklist (demo)','hospital','Max Healthcare','Demo checklist compiled for illustration only - not an official Max Healthcare document','2026-10-24'),
 ('11111111-0000-0000-0000-000000000002','AuroraCare Health Insurance pre-authorisation checklist (demo)','insurer','AuroraCare Health Insurance','Demo checklist compiled for illustration only - not an official AuroraCare Health Insurance document','2026-10-24'),
 ('11111111-0000-0000-0000-000000000003','Generic TPA pre-authorisation checklist (demo)','tpa','Demo TPA Services','Demo checklist compiled for illustration only - fictional TPA','2026-10-24');

insert into public.checklist_items (checklist_id, doc_type, label, guidance, sort_order) values
 ('11111111-0000-0000-0000-000000000001','id_proof','Government photo ID','Aadhaar, PAN, passport or voter ID of the patient',1),
 ('11111111-0000-0000-0000-000000000001','insurance_card','Health insurance card / e-card','Front and back, with policy and member number visible',2),
 ('11111111-0000-0000-0000-000000000001','preauth_form','Pre-authorisation request form','Signed by patient and treating doctor',3),
 ('11111111-0000-0000-0000-000000000001','prescription','Doctor''s admission advice / prescription','Must mention diagnosis and planned procedure',4),
 ('11111111-0000-0000-0000-000000000001','cost_estimate','Hospital cost estimate','Itemised estimate on hospital letterhead',5),
 ('11111111-0000-0000-0000-000000000002','insurance_card','AuroraCare Health Insurance health card','Policy number must match the pre-auth form',1),
 ('11111111-0000-0000-0000-000000000002','id_proof','KYC / photo ID','Name must match the policy',2),
 ('11111111-0000-0000-0000-000000000002','preauth_form','Cashless request form (Part A & B)','Part A by patient, Part B by hospital',3),
 ('11111111-0000-0000-0000-000000000002','prescription','Consultation notes / prescription','Diagnosis, ICD code if available',4),
 ('11111111-0000-0000-0000-000000000002','reports','Investigation reports','Recent lab and imaging reports supporting the diagnosis',5),
 ('11111111-0000-0000-0000-000000000002','cost_estimate','Estimated cost of treatment','Must match amount on pre-auth form',6),
 ('11111111-0000-0000-0000-000000000003','insurance_card','Insurance / TPA card','',1),
 ('11111111-0000-0000-0000-000000000003','id_proof','Photo ID','',2),
 ('11111111-0000-0000-0000-000000000003','preauth_form','Pre-authorisation form','',3),
 ('11111111-0000-0000-0000-000000000003','reports','Supporting reports','',4);

insert into public.cases (id, patient_name, hospital, insurer, tpa, policy_number, admission_date, procedure_name, estimated_cost, status, readiness_score, needs_human_review, is_demo) values
 ('22222222-0000-0000-0000-000000000001','Rahul Sharma (fictional)','Max Healthcare','AuroraCare Health Insurance','Demo TPA Services','DEMO-AUR-000123','2026-11-02','Laparoscopic cholecystectomy',185000,'documents_pending',58,true,true);

insert into public.documents (id, case_id, doc_type, file_name, status, ai_summary) values
 ('33333333-0000-0000-0000-000000000001','22222222-0000-0000-0000-000000000001','insurance_card','demo_auroracare_card.png','present','Demo: card shows policy DEMO-AUR-000123, name Rahul Sharma.'),
 ('33333333-0000-0000-0000-000000000002','22222222-0000-0000-0000-000000000001','id_proof','demo_aadhaar.jpg','present','Demo: photo ID name matches the policy.'),
 ('33333333-0000-0000-0000-000000000003','22222222-0000-0000-0000-000000000001','preauth_form','demo_preauth_form.pdf','needs_attention','Demo: doctor signature missing in Part B.'),
 ('33333333-0000-0000-0000-000000000004','22222222-0000-0000-0000-000000000001','prescription','demo_prescription.pdf','present','Demo: prescription mentions gallstones and planned surgery.'),
 ('33333333-0000-0000-0000-000000000005','22222222-0000-0000-0000-000000000001','reports','demo_ultrasound.jpg','unclear','Demo: image is blurry; date not readable.');

insert into public.validation_results (case_id, document_id, doc_type, status, issue, explanation, source, confidence) values
 ('22222222-0000-0000-0000-000000000001','33333333-0000-0000-0000-000000000001','insurance_card','present',null,'Card is readable and the policy number is visible.','demo',0.92),
 ('22222222-0000-0000-0000-000000000001','33333333-0000-0000-0000-000000000002','id_proof','present',null,'Name on the ID matches the insurance card.','demo',0.9),
 ('22222222-0000-0000-0000-000000000001','33333333-0000-0000-0000-000000000003','preauth_form','needs_attention','Doctor signature missing','The hospital section of the form has no doctor signature or stamp. Ask the hospital insurance desk to complete it.','demo',0.81),
 ('22222222-0000-0000-0000-000000000001','33333333-0000-0000-0000-000000000004','prescription','present',null,'Diagnosis and planned procedure are written clearly.','demo',0.88),
 ('22222222-0000-0000-0000-000000000001','33333333-0000-0000-0000-000000000005','reports','unclear','Report is hard to read','The ultrasound photo is blurry so the date and findings cannot be confirmed. A person will review it.','demo',0.42),
 ('22222222-0000-0000-0000-000000000001',null,'cost_estimate','missing','Cost estimate not uploaded','No hospital cost estimate was found. Ask Max Healthcare billing for an itemised estimate.','demo',1);

insert into public.action_items (case_id, title, detail, priority) values
 ('22222222-0000-0000-0000-000000000001','Get the cost estimate from the hospital','Request an itemised estimate on Max Healthcare letterhead.','high'),
 ('22222222-0000-0000-0000-000000000001','Ask the doctor to sign the pre-auth form','Part B needs the treating doctor''s signature and stamp.','high'),
 ('22222222-0000-0000-0000-000000000001','Re-upload a clear ultrasound report','Scan or photograph the report in good light so the date is readable.','medium');

insert into public.reviewer_notes (case_id, reviewer_name, note) values
 ('22222222-0000-0000-0000-000000000001','Demo Reviewer','Demo note: ultrasound unclear — routed for human review. Waiting on cost estimate.');

insert into public.activity_log (case_id, kind, message, created_at) values
 ('22222222-0000-0000-0000-000000000001','case','Demo case created for Rahul Sharma', now() - interval '2 days'),
 ('22222222-0000-0000-0000-000000000001','upload','5 demo documents uploaded', now() - interval '1 day'),
 ('22222222-0000-0000-0000-000000000001','validation','Demo validation: 1 missing, 1 needs attention, 1 unclear', now() - interval '20 hours'),
 ('22222222-0000-0000-0000-000000000001','review','Demo reviewer flagged ultrasound for human review', now() - interval '3 hours');
