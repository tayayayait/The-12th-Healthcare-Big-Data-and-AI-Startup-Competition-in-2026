import type { ApiCallLog } from "./analysisSchemas.ts";
import type {
  AdverseEventSignal,
  EvidenceItem,
  TrialCandidate,
} from "../evidence/evidenceSchemas.ts";

export type PatientAnalysisSource = "supabase" | "sample" | "empty";
export type PatientAnalysisStatus =
  | "not_started"
  | "running"
  | "partial_success"
  | "success"
  | "failed";

export interface RxNormAnalysisSummary {
  rxcuis: string[];
  properties: Record<string, unknown> | null;
  relatedConcepts: Array<Record<string, unknown>>;
}

export interface PatientAnalysisView {
  source: PatientAnalysisSource;
  analysisRunId?: string;
  status: PatientAnalysisStatus;
  analyzedAt?: string;
  evidenceItems: EvidenceItem[];
  adverseEventSignal: AdverseEventSignal | null;
  trialCandidates: TrialCandidate[];
  apiStatuses: ApiCallLog[];
  rxnorm: RxNormAnalysisSummary;
  hiraDiseaseStats: Record<string, Array<Record<string, unknown>>>;
  hiraDrugIngredients: Array<Record<string, unknown>>;
  hiraDrugUsageStats: Array<Record<string, unknown>>;
  nccLiverDiagnosisStats: Array<Record<string, unknown>>;
  loadError?: string;
}

export interface StoredAnalysisRunRow {
  id: string;
  status: "running" | "partial_success" | "success" | "failed";
  started_at: string;
  finished_at: string | null;
}

export interface StoredEvidenceRow {
  source: string;
  source_url: string;
  query_json: Record<string, unknown>;
  response_summary_json: Record<string, unknown>;
  limitations: string[];
  retrieved_at: string;
}

export interface StoredAdverseEventRow {
  drug_name: string;
  total_reports: number | null;
  serious_report_count: number | null;
  top_reactions_json: Array<{ reaction: string; count: number }>;
}

export interface StoredTrialCandidateRow {
  nct_id: string;
  title: string;
  status: string | null;
  phases: string[] | null;
  conditions: string[] | null;
  interventions: string[] | null;
  locations_json: Array<{
    country: string;
    facility?: string;
    city?: string;
  }> | null;
  match_score: number | null;
  summary_ko?: string | null;
  recommendation_rationale?: string | null;
  result_summary_ko?: string | null;
  result_detail_ko?: string | null;
}

export interface StoredApiCallLogRow {
  api_name: string;
  status: "success" | "failed" | "skipped";
  http_status: number | null;
  duration_ms: number | null;
  result_code: string | null;
  error_message: string | null;
}

interface StoredPatientAnalysisRows {
  run: StoredAnalysisRunRow;
  evidenceRows: StoredEvidenceRow[];
  adverseEventRow: StoredAdverseEventRow | null;
  trialRows: StoredTrialCandidateRow[];
  apiLogRows: StoredApiCallLogRow[];
}

const EMPTY_RXNORM: RxNormAnalysisSummary = {
  rxcuis: [],
  properties: null,
  relatedConcepts: [],
};

const EMPTY_HIRA_DISEASE_STATS: Record<string, Array<Record<string, unknown>>> = {
  nameCode: [],
  genderAge: [],
  inpatientOutpatient: [],
  classes: [],
  area: [],
};

const SOURCE_VALUES = new Set<EvidenceItem["source"]>([
  "NCC",
  "HIRA",
  "HIRA_DISEASE",
  "HIRA_DRUG_INGREDIENT",
  "HIRA_DRUG_USAGE",
  "RxNorm",
  "openFDA",
  "ClinicalTrials",
  "NCI",
  "Gemini",
  "PubMed",
  "SemanticScholar",
]);

const TRIAL_STATUSES = new Set<TrialCandidate["status"]>([
  "Recruiting",
  "Not yet recruiting",
  "Active",
  "Active, not recruiting",
  "Completed",
  "Unknown",
]);

const toRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const toRecordArray = (value: unknown): Array<Record<string, unknown>> =>
  Array.isArray(value)
    ? value.flatMap((item) => {
        const record = toRecord(item);
        return record ? [record] : [];
      })
    : [];

const toTrialStatus = (value: string | null): TrialCandidate["status"] =>
  value && TRIAL_STATUSES.has(value as TrialCandidate["status"])
    ? (value as TrialCandidate["status"])
    : "Unknown";

const HIRA_DISEASE_OPERATION_KEYS: Record<string, string> = {
  getDissNameCodeList1: "nameCode",
  getDissByGenderAgeStats1: "genderAge",
  getDissByHsptlzFrgnStats1: "inpatientOutpatient",
  getDissByClassesStats1: "classes",
  getDissByAreaStats1: "area",
};

const mapHiraDiseaseStats = (
  evidenceItems: EvidenceItem[],
): Record<string, Array<Record<string, unknown>>> => {
  const stats: Record<string, Array<Record<string, unknown>>> = {
    nameCode: [],
    genderAge: [],
    inpatientOutpatient: [],
    classes: [],
    area: [],
  };

  evidenceItems
    .filter((item) => item.source === "HIRA_DISEASE")
    .forEach((item) => {
      const summary = toRecord(item.responseSummaryJson);
      const operation = typeof summary?.operation === "string" ? summary.operation : "";
      const key = HIRA_DISEASE_OPERATION_KEYS[operation];
      if (key) {
        stats[key] = toRecordArray(summary?.items);
      }
    });

  return stats;
};

export const createEmptyPatientAnalysis = (loadError?: string): PatientAnalysisView => ({
  source: "empty",
  status: "not_started",
  evidenceItems: [],
  adverseEventSignal: null,
  trialCandidates: [],
  apiStatuses: [],
  rxnorm: EMPTY_RXNORM,
  hiraDiseaseStats: EMPTY_HIRA_DISEASE_STATS,
  hiraDrugIngredients: [],
  hiraDrugUsageStats: [],
  nccLiverDiagnosisStats: [],
  loadError,
});

export const buildSamplePatientAnalysis = (_patientId: string): PatientAnalysisView => ({
  source: "sample",
  analysisRunId: "00000000-0000-0000-0000-000000000000",
  status: "success",
  analyzedAt: "2026-05-18T05:20:04.000Z",
  rxnorm: {
    rxcuis: ["495881"],
    properties: { rxcui: "495881", name: "sorafenib", tty: "IN" },
    relatedConcepts: [{ rxcui: "645083", name: "Nexavar", tty: "BN" }],
  },
  hiraDiseaseStats: {
    nameCode: [
      {
        sickCd: "C22",
        sickNm: "간 및 간내 담관의 악성 신생물",
        sickEngNm: "Malignant neoplasm of liver and intrahepatic bile ducts",
      },
    ],
    genderAge: [
      {
        sickCd: "C22",
        sickNm: "간 및 간내 담관의 악성 신생물",
        sex: "남",
        age: "60_69세",
        ptntCnt: 1234,
        vstDdcnt: 2450,
        specCnt: 1310,
        rvdRpeTamtAmt: 987654,
        rvdInsupBrdnAmt: 765432,
      },
    ],
    inpatientOutpatient: [],
    classes: [],
    area: [],
  },
  hiraDrugIngredients: [
    {
      gnlNmCd: "100101AGN",
      gnlNm: "sorafenib",
      divNm: "antineoplastic",
      fomnTpNm: "tablet",
      injcPthNm: "oral",
      iqtyTxt: "200",
      unit: "mg",
    },
  ],
  hiraDrugUsageStats: [
    {
      diagYm: "202401",
      insupTpCd: "0",
      meftDivNo: "421",
      meftDivNoNm: "antineoplastic",
      st3SickSym: "C22",
      st3SickSymNm: "liver and intrahepatic bile duct cancer",
      totUseQty: 12840,
      msupUseAmt: 204500000,
    },
  ],
  nccLiverDiagnosisStats: [
    {
      statsTrgtNm: "C22.0",
      ptAge: "60-64",
      ptSexCd: "M",
      ptCntNmvl: 412,
      wholPtCntDnmvl: 2292,
    },
  ],
  evidenceItems: [
    {
      source: "NCC",
      sourceUrl: "http://apis.data.go.kr/B551172/Liver13/lvlDiagByType",
      queryJson: { type: "json", fromYear: "2010", toYear: "2019", numOfRows: "100" },
      responseSummaryJson: {
        items: [
          {
            statsTrgtNm: "C22.0",
            ptAge: "60-64",
            ptSexCd: "M",
            ptCntNmvl: 412,
            wholPtCntDnmvl: 2292,
          },
        ],
      },
      limitations: ["Aggregate distribution data only."],
      retrievedAt: "2026-05-18T05:20:01.000Z",
    },
    {
      source: "HIRA_DRUG_INGREDIENT",
      sourceUrl: "http://apis.data.go.kr/B551182/msupCmpnMeftInfoService/getMajorCmpnNmCdList",
      queryJson: { gnlNm: "sorafenib", numOfRows: "100", pageNo: "1" },
      responseSummaryJson: {
        items: [
          {
            gnlNmCd: "100101AGN",
            gnlNm: "sorafenib",
            divNm: "antineoplastic",
            fomnTpNm: "tablet",
            injcPthNm: "oral",
            iqtyTxt: "200",
            unit: "mg",
          },
        ],
      },
      limitations: ["Ingredient metadata only."],
      retrievedAt: "2026-05-18T05:20:02.000Z",
    },
    {
      source: "HIRA_DRUG_USAGE",
      sourceUrl: "http://apis.data.go.kr/B551182/msupUserInfoService1.2/getMeftDivSickList1.2",
      queryJson: {
        operation: "getMeftDivSickList1.2",
        diagYm: "202401",
        insupTp: "0",
        cpmdPrscTp: "02",
        meftDivNo: "421",
      },
      responseSummaryJson: {
        operation: "getMeftDivSickList1.2",
        resultCode: "00",
        totalCount: 1410,
        items: [
          {
            diagYm: "202401",
            meftDivNo: "421",
            st3SickSym: "C22",
            totUseQty: 12840,
            msupUseAmt: 204500000,
          },
        ],
      },
      limitations: ["Aggregate claims usage data only."],
      retrievedAt: "2026-05-18T05:20:02.500Z",
    },
    {
      source: "HIRA_DISEASE",
      sourceUrl: "http://apis.data.go.kr/B551182/diseaseInfoService1/getDissByGenderAgeStats1",
      queryJson: {
        year: "2022",
        sickCd: "C22",
        sickType: "1",
        medTp: "1",
      },
      responseSummaryJson: {
        operation: "getDissByGenderAgeStats1",
        resultCode: "00",
        totalCount: 18,
        items: [
          {
            sickCd: "C22",
            sex: "남",
            age: "60_69세",
            ptntCnt: 1234,
          },
        ],
      },
      limitations: ["Aggregate claims statistics only."],
      retrievedAt: "2026-05-18T05:20:02.600Z",
    },
    {
      source: "RxNorm",
      sourceUrl: "https://rxnav.nlm.nih.gov/REST/rxcui.json?name=sorafenib",
      queryJson: { name: "sorafenib" },
      responseSummaryJson: {
        normalizedDrugName: "sorafenib",
        rxcuis: ["495881"],
        properties: { rxcui: "495881", name: "sorafenib", tty: "IN" },
        relatedConcepts: [{ rxcui: "645083", name: "Nexavar", tty: "BN" }],
      },
      limitations: ["Terminology mapping only."],
      retrievedAt: "2026-05-18T05:20:02.000Z",
    },
    {
      source: "openFDA",
      sourceUrl: "https://api.fda.gov/drug/event.json",
      queryJson: {
        search: 'patient.drug.openfda.generic_name.exact:"SORAFENIB"',
        limit: "100",
      },
      responseSummaryJson: {
        totalReports: 20574,
        seriousReportCount: 1448,
        topReactions: [
          { reaction: "Hepatic failure", count: 412 },
          { reaction: "Diarrhoea", count: 387 },
        ],
      },
      limitations: ["Spontaneous reports do not establish causality."],
      retrievedAt: "2026-05-18T05:20:03.000Z",
    },
    {
      source: "ClinicalTrials",
      sourceUrl: "https://clinicaltrials.gov/api/v2/studies",
      queryJson: {
        "query.cond": "hepatocellular carcinoma",
        "query.intr": "sorafenib",
        pageSize: "20",
      },
      responseSummaryJson: {
        candidates: [
          {
            nctId: "NCT05123456",
            title: "Sorafenib + Pembrolizumab in Advanced HCC",
            status: "Recruiting",
            phases: ["Phase 2"],
            conditions: ["Hepatocellular Carcinoma"],
            interventions: ["Sorafenib", "Pembrolizumab"],
            locations: [{ country: "Korea, Republic of", facility: "Seoul Hospital" }],
            matchScore: 100,
          },
        ],
      },
      limitations: ["Recruitment data can change."],
      retrievedAt: "2026-05-18T05:20:04.000Z",
    },
  ],
  adverseEventSignal: {
    drugName: "sorafenib",
    totalReports: 20574,
    seriousReportCount: 1448,
    topReactions: [
      { reaction: "Hepatic failure", count: 412 },
      { reaction: "Diarrhoea", count: 387 },
      { reaction: "Hand-foot syndrome", count: 351 },
      { reaction: "Hypertension", count: 298 },
      { reaction: "Fatigue", count: 244 },
    ],
  },
  trialCandidates: [
    {
      nctId: "NCT05123456",
      title: "Sorafenib + Pembrolizumab in Advanced HCC",
      status: "Recruiting",
      phases: ["Phase 2"],
      conditions: ["Liver Cancer", "Hepatocellular Carcinoma"],
      interventions: ["Sorafenib", "Placebo"],
      locations: [
        { country: "Korea, Republic of", facility: "Seoul National University Hospital" },
      ],
      matchScore: 90,
      summaryKo:
        "진행성 또는 절제 불가능한 간세포암 환자를 대상으로 항암 치료 효과와 안전성을 비교하는 임상시험입니다. 화면의 후보점수는 질환명, 약물명, 모집 상태, 국내 기관 여부가 입력 환자 정보와 겹쳐 높게 산정되었습니다.",
      recommendationRationale:
        "간세포암과 소라페닙 관련 조건이 일치해 검토 후보로 표시됩니다. 실제 참여 가능 여부는 이전 치료 이력, 간기능, 혈액검사 수치, 세부 포함/제외 기준을 담당의와 확인해야 합니다.",
      resultSummaryKo:
        "이 샘플 연구 결과 요약은 데모용 문구입니다. 실제 연구 결과 수치는 ClinicalTrials.gov 원문에서 확인해야 합니다.",
      resultDetailKo:
        "완료된 연구는 참여 목적보다 결과 확인용으로 보아야 합니다. 생존기간, 무진행 생존기간, 반응률, 이상사례 같은 지표가 게시된 경우 담당의와 임상적 의미를 확인해야 합니다.",
    },
    {
      nctId: "NCT04891234",
      title: "Lenvatinib vs Sorafenib First-Line in HCC",
      status: "Active",
      phases: ["Phase 3"],
      conditions: ["HCC"],
      interventions: ["Lenvatinib", "Sorafenib"],
      locations: [{ country: "Korea, Republic of", facility: "Multicenter" }],
      matchScore: 80,
    },
    {
      nctId: "NCT05612345",
      title: "TACE + Atezolizumab/Bevacizumab in Intermediate HCC",
      status: "Recruiting",
      phases: ["Phase 2"],
      conditions: ["HCC", "BCLC B"],
      interventions: ["Atezolizumab", "Bevacizumab"],
      locations: [{ country: "Korea, Republic of", facility: "Asan Medical Center" }],
      matchScore: 70,
      summaryKo:
        "BCLC B 병기 간세포암 환자에서 경동맥화학색전술과 면역항암 병용요법을 검토하는 연구입니다. 원문 기준 세부 참여 조건과 치료군 배정 방식은 별도 확인이 필요합니다.",
      recommendationRationale:
        "암종은 일치하지만 관심 약물과 완전히 같지 않아 보조 검토 후보입니다. 담당의에게 현재 병기와 이전 치료 이력 기준으로 해당 연구가 논의 대상인지 확인해야 합니다.",
      resultSummaryKo: "ClinicalTrials.gov에 결과 수치가 게시되지 않았습니다.",
      resultDetailKo: "결과 수치가 없으면 치료 효과나 안전성을 이 화면에서 판단할 수 없습니다.",
    },
  ],
  apiStatuses: [
    { apiName: "NCC_LIVER_DIAGNOSIS", status: "success", httpStatus: 200, durationMs: 412 },
    { apiName: "HIRA_DRUG_INGREDIENT", status: "success", httpStatus: 200, durationMs: 287 },
    { apiName: "HIRA_DRUG_USAGE", status: "success", httpStatus: 200, durationMs: 338 },
    {
      apiName: "HIRA_DISEASE_getDissByGenderAgeStats1",
      status: "success",
      httpStatus: 200,
      durationMs: 318,
    },
    { apiName: "RxNorm", status: "success", httpStatus: 200, durationMs: 98 },
    { apiName: "openFDA", status: "success", httpStatus: 200, durationMs: 612 },
    { apiName: "ClinicalTrials", status: "success", httpStatus: 200, durationMs: 498 },
  ],
});

export const mapStoredPatientAnalysis = ({
  run,
  evidenceRows,
  adverseEventRow,
  trialRows,
  apiLogRows,
}: StoredPatientAnalysisRows): PatientAnalysisView => {
  const evidenceItems: EvidenceItem[] = evidenceRows.flatMap((row) =>
    SOURCE_VALUES.has(row.source as EvidenceItem["source"])
      ? [
          {
            source: row.source as EvidenceItem["source"],
            sourceUrl: row.source_url,
            queryJson: row.query_json,
            responseSummaryJson: row.response_summary_json,
            limitations: row.limitations,
            retrievedAt: row.retrieved_at,
          },
        ]
      : [],
  );
  const rxnormEvidence = evidenceItems.find((item) => item.source === "RxNorm");
  const rxnormSummary = toRecord(rxnormEvidence?.responseSummaryJson);
  const hiraEvidence = evidenceItems.find((item) => item.source === "HIRA_DRUG_INGREDIENT");
  const hiraUsageEvidence = evidenceItems.find((item) => item.source === "HIRA_DRUG_USAGE");
  const nccEvidence = evidenceItems.find((item) => item.source === "NCC");
  const hiraDiseaseStats = mapHiraDiseaseStats(evidenceItems);

  return {
    source: "supabase",
    analysisRunId: run.id,
    status: run.status,
    analyzedAt: run.finished_at ?? run.started_at,
    evidenceItems,
    adverseEventSignal: adverseEventRow
      ? {
          drugName: adverseEventRow.drug_name,
          totalReports: adverseEventRow.total_reports,
          seriousReportCount: adverseEventRow.serious_report_count,
          topReactions: adverseEventRow.top_reactions_json,
        }
      : null,
    trialCandidates: trialRows
      .map((row) => ({
        nctId: row.nct_id,
        title: row.title,
        status: toTrialStatus(row.status),
        phases: row.phases ?? [],
        conditions: row.conditions ?? [],
        interventions: row.interventions ?? [],
        locations: row.locations_json ?? [],
        matchScore: row.match_score ?? 0,
        summaryKo: row.summary_ko ?? undefined,
        recommendationRationale: row.recommendation_rationale ?? undefined,
        resultSummaryKo: row.result_summary_ko ?? undefined,
        resultDetailKo: row.result_detail_ko ?? undefined,
      }))
      .sort((left, right) => right.matchScore - left.matchScore),
    apiStatuses: apiLogRows.map((row) => ({
      apiName: row.api_name,
      status: row.status,
      httpStatus: row.http_status,
      durationMs: row.duration_ms,
      resultCode: row.result_code,
      errorMessage: row.error_message,
    })),
    rxnorm: {
      rxcuis: Array.isArray(rxnormSummary?.rxcuis)
        ? rxnormSummary.rxcuis.filter((value): value is string => typeof value === "string")
        : [],
      properties: toRecord(rxnormSummary?.properties),
      relatedConcepts: toRecordArray(rxnormSummary?.relatedConcepts),
    },
    hiraDiseaseStats,
    hiraDrugIngredients: toRecordArray(toRecord(hiraEvidence?.responseSummaryJson)?.items),
    hiraDrugUsageStats: toRecordArray(toRecord(hiraUsageEvidence?.responseSummaryJson)?.items),
    nccLiverDiagnosisStats: toRecordArray(toRecord(nccEvidence?.responseSummaryJson)?.items),
  };
};
