import { isSupabaseConfigured } from "../../lib/supabase/config.ts";
import { supabase } from "../../lib/supabase/client.ts";
import type { PatientSummary } from "../patients/patientRepository.ts";
import {
  createEmptyPatientAnalysis,
  mapStoredPatientAnalysis,
  type PatientAnalysisView,
  type StoredAdverseEventRow,
  type StoredAnalysisRunRow,
  type StoredApiCallLogRow,
  type StoredEvidenceRow,
  type StoredTrialCandidateRow,
} from "./analysisResultModel.ts";

export { createEmptyPatientAnalysis, mapStoredPatientAnalysis } from "./analysisResultModel.ts";
export type {
  PatientAnalysisSource,
  PatientAnalysisStatus,
  PatientAnalysisView,
  RxNormAnalysisSummary,
} from "./analysisResultModel.ts";

export const getPatientAnalysis = async (patient: PatientSummary): Promise<PatientAnalysisView> => {
  if (patient.dataSource === "sample") {
    return createEmptyPatientAnalysis("샘플 환자입니다. 새 환자를 등록하고 분석을 실행하세요.");
  }

  if (!isSupabaseConfigured() || !patient.databaseId) {
    return createEmptyPatientAnalysis("No persisted analysis is available for this patient.");
  }

  try {
    const { data: runData, error: runError } = await supabase
      .from("analysis_runs")
      .select("id,status,started_at,finished_at")
      .eq("patient_id", patient.databaseId)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (runError) {
      throw runError;
    }
    if (!runData) {
      return createEmptyPatientAnalysis();
    }

    const run = runData as StoredAnalysisRunRow;
    const [
      { data: evidenceData, error: evidenceError },
      { data: adverseData, error: adverseError },
      { data: trialData, error: trialError },
      { data: apiLogData, error: apiLogError },
    ] = await Promise.all([
      supabase
        .from("evidence_items")
        .select("source,source_url,query_json,response_summary_json,limitations,retrieved_at")
        .eq("analysis_run_id", run.id)
        .order("retrieved_at", { ascending: true }),
      supabase
        .from("adverse_event_signals")
        .select("drug_name,total_reports,serious_report_count,top_reactions_json")
        .eq("analysis_run_id", run.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("trial_candidates")
        .select(
          "nct_id,title,status,phases,conditions,interventions,locations_json,match_score,summary_ko,recommendation_rationale,result_summary_ko,result_detail_ko",
        )
        .eq("analysis_run_id", run.id)
        .order("match_score", { ascending: false }),
      supabase
        .from("api_call_logs")
        .select("api_name,status,http_status,duration_ms,result_code,error_message")
        .eq("analysis_run_id", run.id)
        .order("created_at", { ascending: true }),
    ]);

    if (evidenceError || adverseError || trialError || apiLogError) {
      throw evidenceError ?? adverseError ?? trialError ?? apiLogError;
    }

    return mapStoredPatientAnalysis({
      run,
      evidenceRows: (evidenceData ?? []) as StoredEvidenceRow[],
      adverseEventRow: (adverseData ?? null) as StoredAdverseEventRow | null,
      trialRows: (trialData ?? []) as StoredTrialCandidateRow[],
      apiLogRows: (apiLogData ?? []) as StoredApiCallLogRow[],
    });
  } catch (error) {
    return createEmptyPatientAnalysis(
      error instanceof Error ? error.message : "Failed to load stored analysis.",
    );
  }
};
