-- 환자 테이블에 PubMed 논문 분석 결과를 저장할 JSONB 컬럼 추가
alter table public.patients add column literature_guide_json jsonb;
