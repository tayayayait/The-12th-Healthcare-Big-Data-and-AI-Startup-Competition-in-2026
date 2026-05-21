import type { PatientSummary } from "../patients/patientRepository";
import type { PatientAnalysisView } from "../analysis/analysisResultModel";
import type { LiteratureSearchResponse } from "../literature/literatureSchemas";
import type { GeneratedReport } from "./reportSchemas";

export interface FullReportData {
  patient: PatientSummary;
  analysis: PatientAnalysisView;
  literature?: LiteratureSearchResponse;
  report: GeneratedReport;
  
  // Section Flags
  hasAdverseData: boolean;
  hasTrials: boolean;
  hasNccStats: boolean;
  hasHiraStats: boolean;
  hasCohortStats: boolean;
  hasLiterature: boolean;
}

export function assembleFullReportData(
  patient: PatientSummary,
  analysis: PatientAnalysisView,
  report: GeneratedReport,
  literature?: LiteratureSearchResponse
): FullReportData {
  const hasAdverseData = (analysis.adverseEventSignal?.topReactions?.length ?? 0) > 0;
  const hasTrials = analysis.trialCandidates.length > 0;
  const hasNccStats = analysis.nccLiverDiagnosisStats.length > 0;
  const hasHiraStats = Object.values(analysis.hiraDiseaseStats).some(arr => arr.length > 0);
  
  return {
    patient,
    analysis,
    literature,
    report,
    
    hasAdverseData,
    hasTrials,
    hasNccStats,
    hasHiraStats,
    hasCohortStats: hasNccStats || hasHiraStats,
    hasLiterature: literature?.status === "success" && literature.results.some(r => r.papers.length > 0),
  };
}
