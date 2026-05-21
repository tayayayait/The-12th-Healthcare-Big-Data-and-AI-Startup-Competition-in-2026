import {
  buildSamplePatientAnalysis,
  mapStoredPatientAnalysis,
} from "./analysis/analysisResultModel.ts";

const sample = buildSamplePatientAnalysis("PT-0001");
if (sample.source !== "sample") {
  throw new Error("sample patients should expose sample analysis results.");
}
if (sample.evidenceItems.length < 4) {
  throw new Error("sample analysis should contain the evidence required by patient screens.");
}
if (sample.trialCandidates[0]?.nctId !== "NCT05123456") {
  throw new Error("sample analysis should preserve trial candidates for demo screens.");
}

const stored = mapStoredPatientAnalysis({
  run: {
    id: "00000000-0000-0000-0000-000000000001",
    status: "partial_success",
    started_at: "2026-05-18T12:00:00.000Z",
    finished_at: "2026-05-18T12:01:00.000Z",
  },
  evidenceRows: [
    {
      source: "RxNorm",
      source_url: "https://rxnav.nlm.nih.gov/REST/rxcui.json?name=sorafenib",
      query_json: { name: "sorafenib" },
      response_summary_json: {
        normalizedDrugName: "sorafenib",
        rxcuis: ["495881"],
      },
      limitations: [],
      retrieved_at: "2026-05-18T12:00:05.000Z",
    },
  ],
  adverseEventRow: {
    drug_name: "sorafenib",
    total_reports: 12,
    serious_report_count: 3,
    top_reactions_json: [{ reaction: "Hepatic failure", count: 7 }],
  },
  trialRows: [
    {
      nct_id: "NCT05123456",
      title: "Sorafenib study",
      status: null,
      phases: ["PHASE2"],
      conditions: ["Hepatocellular Carcinoma"],
      interventions: ["Sorafenib"],
      locations_json: [{ country: "Korea, Republic of" }],
      match_score: 90,
      summary_ko: "ClinicalTrials.gov 원문 기반 한국어 요약입니다.",
      recommendation_rationale: "후보로 표시된 이유와 담당의 확인 항목입니다.",
      result_summary_ko: "치료 결과 요약입니다.",
      result_detail_ko: "주요 수치와 이상사례 요약입니다.",
    },
  ],
  apiLogRows: [
    {
      api_name: "RxNorm",
      status: "success",
      http_status: 200,
      duration_ms: 120,
      result_code: null,
      error_message: null,
    },
  ],
});

if (stored.status !== "partial_success") {
  throw new Error("stored analysis status should match the latest analysis run.");
}
if (stored.trialCandidates[0]?.status !== "Unknown") {
  throw new Error("null persisted trial status should normalize to Unknown.");
}
if (stored.trialCandidates[0]?.summaryKo !== "ClinicalTrials.gov 원문 기반 한국어 요약입니다.") {
  throw new Error("stored analysis should hydrate AI trial summaries.");
}
if (stored.trialCandidates[0]?.resultSummaryKo !== "치료 결과 요약입니다.") {
  throw new Error("stored analysis should hydrate AI trial result summaries.");
}
if (stored.rxnorm.rxcuis[0] !== "495881") {
  throw new Error("stored RxNorm evidence should hydrate the analysis summary.");
}
