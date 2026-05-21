-- ================================================================
-- 데모 환경용 RLS 정책: anon 역할에 대한 접근 허용
-- 프로덕션 배포 전 반드시 제거 또는 인증 기반 정책으로 교체 필요
-- ================================================================

-- 1. user_id를 nullable로 변경 (데모 환경에서 인증 없이 환자 생성 허용)
alter table public.patients alter column user_id drop not null;

-- 2. patients 테이블: anon도 SELECT 가능 (user_id가 null인 레코드 포함)
create policy "patients_select_demo"
on public.patients for select
using (
  user_id is null
  or user_id = auth.uid()
);

-- 3. patients 테이블: anon도 INSERT 가능
create policy "patients_insert_demo"
on public.patients for insert
with check (
  user_id is null
  or user_id = auth.uid()
);

-- 4. patients 테이블: anon도 UPDATE 가능 (소프트 삭제 포함)
create policy "patients_update_demo"
on public.patients for update
using (
  user_id is null
  or user_id = auth.uid()
)
with check (
  user_id is null
  or user_id = auth.uid()
);

-- 5. patients 테이블: anon도 DELETE 가능 (실제 하드 삭제용)
create policy "patients_delete_demo"
on public.patients for delete
using (
  user_id is null
  or user_id = auth.uid()
);

-- 6. patient_drugs 테이블: 관련 환자가 user_id=null이면 접근 허용
create policy "patient_drugs_select_demo"
on public.patient_drugs for select
using (
  exists (
    select 1 from public.patients p
    where p.id = patient_drugs.patient_id
      and p.user_id is null
  )
);

create policy "patient_drugs_insert_demo"
on public.patient_drugs for insert
with check (
  exists (
    select 1 from public.patients p
    where p.id = patient_drugs.patient_id
      and p.user_id is null
  )
);

-- 7. analysis_runs 테이블: 관련 환자가 user_id=null이면 접근 허용
create policy "analysis_runs_select_demo"
on public.analysis_runs for select
using (
  exists (
    select 1 from public.patients p
    where p.id = analysis_runs.patient_id
      and p.user_id is null
  )
);

-- 8. evidence_items 테이블: 데모 접근 허용
create policy "evidence_items_select_demo"
on public.evidence_items for select
using (
  exists (
    select 1
    from public.analysis_runs ar
    join public.patients p on p.id = ar.patient_id
    where ar.id = evidence_items.analysis_run_id
      and p.user_id is null
  )
);

-- 9. adverse_event_signals 테이블: 데모 접근 허용
create policy "adverse_event_signals_select_demo"
on public.adverse_event_signals for select
using (
  exists (
    select 1
    from public.analysis_runs ar
    join public.patients p on p.id = ar.patient_id
    where ar.id = adverse_event_signals.analysis_run_id
      and p.user_id is null
  )
);

-- 10. trial_candidates 테이블: 데모 접근 허용
create policy "trial_candidates_select_demo"
on public.trial_candidates for select
using (
  exists (
    select 1
    from public.analysis_runs ar
    join public.patients p on p.id = ar.patient_id
    where ar.id = trial_candidates.analysis_run_id
      and p.user_id is null
  )
);

-- 11. reports 테이블: 데모 접근 허용
create policy "reports_select_demo"
on public.reports for select
using (
  exists (
    select 1
    from public.analysis_runs ar
    join public.patients p on p.id = ar.patient_id
    where ar.id = reports.analysis_run_id
      and p.user_id is null
  )
);
