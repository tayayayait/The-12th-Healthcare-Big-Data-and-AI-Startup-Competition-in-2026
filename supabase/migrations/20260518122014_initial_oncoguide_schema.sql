create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'clinician' check (role in ('clinician', 'researcher', 'admin')),
  created_at timestamptz not null default now()
);

create table public.patients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  age integer check (age between 0 and 120),
  sex text not null default 'unknown' check (sex in ('M', 'F', 'unknown')),
  cancer_type text not null,
  diagnosis_code text,
  stage text,
  source_text text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger patients_set_updated_at
before update on public.patients
for each row execute function public.set_updated_at();

create table public.patient_drugs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  raw_name text not null,
  normalized_name text,
  rxcui text,
  gnl_nm_cd text,
  gnl_nm text,
  meft_div_no text,
  created_at timestamptz not null default now()
);

create table public.analysis_runs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  status text not null default 'running' check (
    status in ('running', 'partial_success', 'success', 'failed')
  ),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  error_code text,
  error_message text
);

create table public.evidence_items (
  id uuid primary key default gen_random_uuid(),
  analysis_run_id uuid not null references public.analysis_runs(id) on delete cascade,
  source text not null,
  source_url text not null,
  query_json jsonb not null default '{}'::jsonb,
  response_summary_json jsonb not null default '{}'::jsonb,
  limitations text[] not null default '{}',
  retrieved_at timestamptz not null default now()
);

create table public.adverse_event_signals (
  id uuid primary key default gen_random_uuid(),
  analysis_run_id uuid not null references public.analysis_runs(id) on delete cascade,
  drug_name text not null,
  total_reports integer,
  serious_report_count integer,
  top_reactions_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table public.trial_candidates (
  id uuid primary key default gen_random_uuid(),
  analysis_run_id uuid not null references public.analysis_runs(id) on delete cascade,
  nct_id text not null,
  title text not null,
  status text,
  phases text[],
  conditions text[],
  interventions text[],
  locations_json jsonb not null default '[]'::jsonb,
  match_score integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  analysis_run_id uuid not null references public.analysis_runs(id) on delete cascade,
  report_type text not null default 'clinician_summary',
  content_json jsonb not null,
  created_at timestamptz not null default now()
);

create table public.api_call_logs (
  id uuid primary key default gen_random_uuid(),
  analysis_run_id uuid references public.analysis_runs(id) on delete set null,
  api_name text not null,
  status text not null check (status in ('success', 'failed', 'skipped')),
  http_status integer,
  duration_ms integer,
  result_code text,
  error_message text,
  created_at timestamptz not null default now()
);

create index patients_user_id_idx on public.patients(user_id);
create index patient_drugs_patient_id_idx on public.patient_drugs(patient_id);
create index analysis_runs_patient_id_idx on public.analysis_runs(patient_id);
create index evidence_items_analysis_run_id_idx on public.evidence_items(analysis_run_id);
create index adverse_event_signals_analysis_run_id_idx on public.adverse_event_signals(analysis_run_id);
create index trial_candidates_analysis_run_id_idx on public.trial_candidates(analysis_run_id);
create index reports_analysis_run_id_idx on public.reports(analysis_run_id);
create index api_call_logs_analysis_run_id_idx on public.api_call_logs(analysis_run_id);

alter table public.profiles enable row level security;
alter table public.patients enable row level security;
alter table public.patient_drugs enable row level security;
alter table public.analysis_runs enable row level security;
alter table public.evidence_items enable row level security;
alter table public.adverse_event_signals enable row level security;
alter table public.trial_candidates enable row level security;
alter table public.reports enable row level security;
alter table public.api_call_logs enable row level security;

create policy "profiles_select_own"
on public.profiles for select
using (id = auth.uid());

create policy "profiles_insert_own"
on public.profiles for insert
with check (id = auth.uid());

create policy "profiles_update_own"
on public.profiles for update
using (id = auth.uid())
with check (id = auth.uid());

create policy "patients_select_own"
on public.patients for select
using (user_id = auth.uid() and deleted_at is null);

create policy "patients_insert_own"
on public.patients for insert
with check (user_id = auth.uid());

create policy "patients_update_own"
on public.patients for update
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "patient_drugs_select_own"
on public.patient_drugs for select
using (
  exists (
    select 1 from public.patients p
    where p.id = patient_drugs.patient_id
      and p.user_id = auth.uid()
      and p.deleted_at is null
  )
);

create policy "patient_drugs_insert_own"
on public.patient_drugs for insert
with check (
  exists (
    select 1 from public.patients p
    where p.id = patient_drugs.patient_id
      and p.user_id = auth.uid()
      and p.deleted_at is null
  )
);

create policy "patient_drugs_update_own"
on public.patient_drugs for update
using (
  exists (
    select 1 from public.patients p
    where p.id = patient_drugs.patient_id
      and p.user_id = auth.uid()
      and p.deleted_at is null
  )
)
with check (
  exists (
    select 1 from public.patients p
    where p.id = patient_drugs.patient_id
      and p.user_id = auth.uid()
      and p.deleted_at is null
  )
);

create policy "patient_drugs_delete_own"
on public.patient_drugs for delete
using (
  exists (
    select 1 from public.patients p
    where p.id = patient_drugs.patient_id
      and p.user_id = auth.uid()
      and p.deleted_at is null
  )
);

create policy "analysis_runs_select_own"
on public.analysis_runs for select
using (
  exists (
    select 1 from public.patients p
    where p.id = analysis_runs.patient_id
      and p.user_id = auth.uid()
      and p.deleted_at is null
  )
);

create policy "evidence_items_select_own"
on public.evidence_items for select
using (
  exists (
    select 1
    from public.analysis_runs ar
    join public.patients p on p.id = ar.patient_id
    where ar.id = evidence_items.analysis_run_id
      and p.user_id = auth.uid()
      and p.deleted_at is null
  )
);

create policy "adverse_event_signals_select_own"
on public.adverse_event_signals for select
using (
  exists (
    select 1
    from public.analysis_runs ar
    join public.patients p on p.id = ar.patient_id
    where ar.id = adverse_event_signals.analysis_run_id
      and p.user_id = auth.uid()
      and p.deleted_at is null
  )
);

create policy "trial_candidates_select_own"
on public.trial_candidates for select
using (
  exists (
    select 1
    from public.analysis_runs ar
    join public.patients p on p.id = ar.patient_id
    where ar.id = trial_candidates.analysis_run_id
      and p.user_id = auth.uid()
      and p.deleted_at is null
  )
);

create policy "reports_select_own"
on public.reports for select
using (
  exists (
    select 1
    from public.analysis_runs ar
    join public.patients p on p.id = ar.patient_id
    where ar.id = reports.analysis_run_id
      and p.user_id = auth.uid()
      and p.deleted_at is null
  )
);

create policy "api_call_logs_select_own"
on public.api_call_logs for select
using (
  analysis_run_id is null
  or exists (
    select 1
    from public.analysis_runs ar
    join public.patients p on p.id = ar.patient_id
    where ar.id = api_call_logs.analysis_run_id
      and p.user_id = auth.uid()
      and p.deleted_at is null
  )
);
