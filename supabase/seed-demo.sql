-- ============================================================
-- OncoGuide AI — 데모용 RLS 개방 + 시드 데이터
-- Supabase SQL Editor에서 실행하세요
-- ============================================================

-- ■ 1. 기존 RLS 정책 삭제 및 데모용 개방 정책 추가
-- patients
DROP POLICY IF EXISTS "patients_select_own" ON public.patients;
DROP POLICY IF EXISTS "patients_insert_own" ON public.patients;
DROP POLICY IF EXISTS "patients_update_own" ON public.patients;
CREATE POLICY "patients_anon_select" ON public.patients FOR SELECT USING (deleted_at IS NULL);
CREATE POLICY "patients_anon_insert" ON public.patients FOR INSERT WITH CHECK (true);
CREATE POLICY "patients_anon_update" ON public.patients FOR UPDATE USING (true) WITH CHECK (true);

-- patient_drugs
DROP POLICY IF EXISTS "patient_drugs_select_own" ON public.patient_drugs;
DROP POLICY IF EXISTS "patient_drugs_insert_own" ON public.patient_drugs;
DROP POLICY IF EXISTS "patient_drugs_update_own" ON public.patient_drugs;
DROP POLICY IF EXISTS "patient_drugs_delete_own" ON public.patient_drugs;
CREATE POLICY "patient_drugs_anon_select" ON public.patient_drugs FOR SELECT USING (true);
CREATE POLICY "patient_drugs_anon_insert" ON public.patient_drugs FOR INSERT WITH CHECK (true);
CREATE POLICY "patient_drugs_anon_update" ON public.patient_drugs FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "patient_drugs_anon_delete" ON public.patient_drugs FOR DELETE USING (true);

-- analysis_runs
DROP POLICY IF EXISTS "analysis_runs_select_own" ON public.analysis_runs;
CREATE POLICY "analysis_runs_anon_select" ON public.analysis_runs FOR SELECT USING (true);
CREATE POLICY "analysis_runs_anon_insert" ON public.analysis_runs FOR INSERT WITH CHECK (true);

-- evidence_items
DROP POLICY IF EXISTS "evidence_items_select_own" ON public.evidence_items;
CREATE POLICY "evidence_items_anon_select" ON public.evidence_items FOR SELECT USING (true);
CREATE POLICY "evidence_items_anon_insert" ON public.evidence_items FOR INSERT WITH CHECK (true);

-- adverse_event_signals
DROP POLICY IF EXISTS "adverse_event_signals_select_own" ON public.adverse_event_signals;
CREATE POLICY "adverse_event_signals_anon_select" ON public.adverse_event_signals FOR SELECT USING (true);
CREATE POLICY "adverse_event_signals_anon_insert" ON public.adverse_event_signals FOR INSERT WITH CHECK (true);

-- trial_candidates
DROP POLICY IF EXISTS "trial_candidates_select_own" ON public.trial_candidates;
CREATE POLICY "trial_candidates_anon_select" ON public.trial_candidates FOR SELECT USING (true);
CREATE POLICY "trial_candidates_anon_insert" ON public.trial_candidates FOR INSERT WITH CHECK (true);

-- reports
DROP POLICY IF EXISTS "reports_select_own" ON public.reports;
CREATE POLICY "reports_anon_select" ON public.reports FOR SELECT USING (true);
CREATE POLICY "reports_anon_insert" ON public.reports FOR INSERT WITH CHECK (true);

-- api_call_logs
DROP POLICY IF EXISTS "api_call_logs_select_own" ON public.api_call_logs;
CREATE POLICY "api_call_logs_anon_select" ON public.api_call_logs FOR SELECT USING (true);
CREATE POLICY "api_call_logs_anon_insert" ON public.api_call_logs FOR INSERT WITH CHECK (true);

-- ■ 2. patients 테이블에서 user_id NOT NULL 제약 제거 (데모용)
ALTER TABLE public.patients ALTER COLUMN user_id DROP NOT NULL;

-- ============================================================
-- ■ 3. 시드 데이터 삽입
-- source 값은 코드의 SOURCE_VALUES와 정확히 일치해야 합니다:
--   NCC, HIRA, HIRA_DISEASE, HIRA_DRUG_INGREDIENT, HIRA_DRUG_USAGE, RxNorm, openFDA, ClinicalTrials
-- ============================================================

-- 환자 1명: 간암 III기, 남성 62세, Sorafenib
INSERT INTO public.patients (id, user_id, display_name, age, sex, cancer_type, diagnosis_code, stage, source_text)
VALUES (
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  NULL,
  'PT-0062',
  62,
  'M',
  'liver_cancer',
  'C22.0',
  'III',
  '62세 남성 환자. 간세포암(HCC) Stage III 진단. B형 간염 보유자. 현재 Sorafenib 400mg BID 1차 치료 진행 중. 기저질환: 제2형 당뇨병, 간경변(Child-Pugh B). AFP 1,200 ng/mL.'
);

-- 약물
INSERT INTO public.patient_drugs (patient_id, raw_name, normalized_name, rxcui)
VALUES (
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  'Sorafenib',
  'sorafenib',
  '495881'
);

-- 분석 실행
INSERT INTO public.analysis_runs (id, patient_id, status, started_at, finished_at)
VALUES (
  'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  'success',
  now() - interval '5 minutes',
  now() - interval '2 minutes'
);

-- ──────────────────────────────────────────
-- 근거 자료 (evidence_items)
-- source 값이 코드의 SOURCE_VALUES와 매칭되어야 함
-- responseSummaryJson 구조가 mapStoredPatientAnalysis와 매칭되어야 함
-- ──────────────────────────────────────────

-- NCC 간암 통계 (source="NCC", responseSummaryJson.items = [...])
INSERT INTO public.evidence_items (analysis_run_id, source, source_url, query_json, response_summary_json, limitations) VALUES
(
  'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  'NCC',
  'https://openapi.ncc.re.kr',
  '{"cancerType": "liver", "stage": "III"}'::jsonb,
  '{"items": [
    {"statsTrgtNm": "간세포암 III기", "ptAge": "60~69", "ptSexCd": "남성", "ptCntNmvl": 4280, "wholPtCntDnmvl": 15320},
    {"statsTrgtNm": "간세포암 III기", "ptAge": "50~59", "ptSexCd": "남성", "ptCntNmvl": 3150, "wholPtCntDnmvl": 15320},
    {"statsTrgtNm": "간세포암 III기", "ptAge": "70~79", "ptSexCd": "남성", "ptCntNmvl": 2890, "wholPtCntDnmvl": 15320},
    {"statsTrgtNm": "간세포암 II기", "ptAge": "60~69", "ptSexCd": "남성", "ptCntNmvl": 5120, "wholPtCntDnmvl": 15320},
    {"statsTrgtNm": "간세포암 IV기", "ptAge": "60~69", "ptSexCd": "남성", "ptCntNmvl": 1830, "wholPtCntDnmvl": 15320}
  ]}'::jsonb,
  ARRAY['NCC 공개 통계 데이터로 개인정보 미포함']
);

-- HIRA 질병 성별·연령 통계 (source="HIRA_DISEASE", responseSummaryJson.operation + items)
INSERT INTO public.evidence_items (analysis_run_id, source, source_url, query_json, response_summary_json, limitations) VALUES
(
  'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  'HIRA_DISEASE',
  'https://openapi.hira.or.kr',
  '{"diagnosisCode": "C22", "year": "2025"}'::jsonb,
  '{"operation": "getDissByGenderAgeStats1", "items": [
    {"sickCd": "C22.0", "sex": "남성", "age": "60~69", "ptntCnt": 12450},
    {"sickCd": "C22.0", "sex": "남성", "age": "50~59", "ptntCnt": 9870},
    {"sickCd": "C22.0", "sex": "여성", "age": "60~69", "ptntCnt": 3210},
    {"sickCd": "C22.0", "sex": "남성", "age": "70~79", "ptntCnt": 8320},
    {"sickCd": "C22.0", "sex": "여성", "age": "50~59", "ptntCnt": 2140},
    {"sickCd": "C22.0", "sex": "남성", "age": "40~49", "ptntCnt": 4560}
  ]}'::jsonb,
  ARRAY['HIRA 공개 통계 데이터']
);

-- RxNorm (source="RxNorm", responseSummaryJson.rxcuis = [...])
INSERT INTO public.evidence_items (analysis_run_id, source, source_url, query_json, response_summary_json, limitations) VALUES
(
  'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  'RxNorm',
  'https://rxnav.nlm.nih.gov',
  '{"drugName": "Sorafenib"}'::jsonb,
  '{"rxcuis": ["495881"], "properties": {"name": "sorafenib", "tty": "IN"}, "relatedConcepts": []}'::jsonb,
  ARRAY['NLM RxNorm API']
);

-- HIRA DUR 의약품 성분 (source="HIRA_DRUG_INGREDIENT", responseSummaryJson.items = [...])
INSERT INTO public.evidence_items (analysis_run_id, source, source_url, query_json, response_summary_json, limitations) VALUES
(
  'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  'HIRA_DRUG_INGREDIENT',
  'https://openapi.hira.or.kr',
  '{"ingredientCode": "495881"}'::jsonb,
  '{"items": [{"gnlNm": "Sorafenib tosylate", "gnlNmCd": "495881", "divNm": "항악성종양제", "fomnTpNm": "필름코팅정", "injcPthNm": "경구", "iqtyTxt": "200", "unit": "mg"}]}'::jsonb,
  ARRAY['HIRA DUR 의약품 성분 정보']
);

-- 부작용 신호 (openFDA)
INSERT INTO public.adverse_event_signals (analysis_run_id, drug_name, total_reports, serious_report_count, top_reactions_json)
VALUES (
  'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  'Sorafenib',
  8542,
  5231,
  '[
    {"reaction": "설사 (Diarrhea)", "count": 1823},
    {"reaction": "수족피부반응 (HFSR)", "count": 1456},
    {"reaction": "피로 (Fatigue)", "count": 1289},
    {"reaction": "고혈압 (Hypertension)", "count": 987},
    {"reaction": "식욕감소 (Decreased appetite)", "count": 756},
    {"reaction": "오심 (Nausea)", "count": 623},
    {"reaction": "발진 (Rash)", "count": 534}
  ]'::jsonb
);

-- 임상시험 후보 (ClinicalTrials.gov)
INSERT INTO public.trial_candidates (
  analysis_run_id,
  nct_id,
  title,
  status,
  phases,
  conditions,
  interventions,
  locations_json,
  match_score,
  summary_ko,
  recommendation_rationale,
  result_summary_ko,
  result_detail_ko
) VALUES
(
  'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  'NCT05904886',
  'Atezolizumab + Bevacizumab vs Sorafenib in Unresectable HCC (Phase III)',
  'Recruiting',
  ARRAY['Phase 3'],
  ARRAY['Hepatocellular Carcinoma', 'Liver Cancer'],
  ARRAY['Atezolizumab', 'Bevacizumab', 'Sorafenib'],
  '[{"facility": "서울대학교병원", "country": "South Korea"}]'::jsonb,
  92,
  '절제 불가능한 간세포암 환자에서 아테졸리주맙+베바시주맙 병용요법과 소라페닙을 비교하는 3상 임상시험입니다. 모집 상태와 국내 기관 정보가 있어 원문 확인 후 담당의와 상담할 수 있는 후보입니다.',
  '환자의 암종과 소라페닙 관련 조건이 겹쳐 표시된 후보입니다. 실제 참여 가능 여부는 이전 치료 이력, 간기능, 혈액검사 수치, 세부 포함/제외 기준을 원문과 담당의에게 확인해야 합니다.',
  'ClinicalTrials.gov에 결과 수치가 게시되지 않았습니다.',
  '결과 수치가 없으면 치료 효과나 안전성을 이 화면에서 판단할 수 없습니다.'
),
(
  'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  'NCT06123456',
  'Durvalumab + Tremelimumab for Advanced HCC (HIMALAYA Extension)',
  'Active, not recruiting',
  ARRAY['Phase 3'],
  ARRAY['Advanced Hepatocellular Carcinoma'],
  ARRAY['Durvalumab', 'Tremelimumab'],
  '[{"facility": "삼성서울병원", "country": "South Korea"}]'::jsonb,
  85,
  '진행성 간세포암 환자에서 더발루맙+트레멜리무맙 병용요법을 평가하는 임상시험 후보입니다. 현재 화면 기준으로는 모집 종료 상태이므로 신규 참여 가능성은 원문 확인이 필요합니다.',
  '암종과 국내 기관 조건이 맞아 검토 후보로 표시됩니다. 모집 종료 상태와 실제 등록 가능성은 담당의와 연구기관 확인이 필요합니다.',
  'ClinicalTrials.gov에 결과 수치가 게시되지 않았습니다.',
  '결과 수치가 없으면 치료 효과나 안전성을 이 화면에서 판단할 수 없습니다.'
),
(
  'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  'NCT04039607',
  'Lenvatinib + Pembrolizumab in First-Line Advanced HCC (LEAP-002)',
  'Completed',
  ARRAY['Phase 3'],
  ARRAY['Hepatocellular Carcinoma'],
  ARRAY['Lenvatinib', 'Pembrolizumab'],
  '[{"facility": "서울아산병원", "country": "South Korea"}]'::jsonb,
  78,
  '1차 치료 진행성 간세포암 환자에서 렌바티닙+펨브롤리주맙 치료를 평가한 3상 임상시험 후보입니다. 완료된 연구라 참여 목적보다 치료 근거 확인용으로 보는 것이 적절합니다.',
  '암종과 1차 치료 맥락이 유사해 표시된 후보입니다. 완료된 연구이므로 참여 가능성보다 원문 결과와 현재 표준치료와의 관계를 담당의에게 확인해야 합니다.',
  '완료된 연구입니다. 공개 결과가 있는 경우 치료 결과 확인용으로 참고할 수 있습니다.',
  '현재 데모 데이터에는 상세 결과 수치가 포함되어 있지 않습니다. 실제 결과 수치는 ClinicalTrials.gov 원문에서 확인해야 합니다.'
);

-- API 호출 로그
INSERT INTO public.api_call_logs (analysis_run_id, api_name, status, http_status, duration_ms, result_code) VALUES
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'RxNorm (NLM)',          'success', 200, 342,  'EXACT_MATCH'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'HIRA DUR 의약품 성분',   'success', 200, 1205, 'OK_1_INGREDIENT'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'openFDA Drug Events',   'success', 200, 876,  'OK_8542_REPORTS'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'ClinicalTrials.gov',    'success', 200, 1543, 'OK_3_TRIALS'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'NCC 간암 통계',          'success', 200, 923,  'OK_5_ROWS'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'HIRA 질병 통계',         'success', 200, 1102, 'OK_6_ROWS');

-- ============================================================
-- 완료! 브라우저에서 새로고침하면 데이터가 표시됩니다.
-- ============================================================
