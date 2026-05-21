import {
  analysisFeatureFlagsSchema,
  analyzePatientRequestSchema,
  apiCallLogSchema,
} from "@/features/analysis/analysisSchemas";
import { evidenceItemSchema, trialCandidateSchema } from "@/features/evidence/evidenceSchemas";
import {
  patientInputFormSchema,
  structuredPatientSchema,
  structurePatientPayloadSchema,
} from "@/features/patients/patientSchemas";
import {
  createPatientDraft,
  getPatientById,
  listPatientSummaries,
  type PatientDataSource,
  type PatientSummary,
} from "@/features/patients/patientRepository";
import {
  generatedReportSchema,
  reportGenerationRequestSchema,
} from "@/features/reports/reportSchemas";

type Expect<T extends true> = T;
type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const patientInput = patientInputFormSchema.parse({
  sourceText: "62세 남성, 간세포암 III기. Sorafenib 1차 치료 예정.",
  cancerType: "liver_cancer",
  stage: "III",
  age: "62",
  sex: "M",
  treatmentDrug: "Sorafenib",
  treatmentPurpose: "first_line",
});

type PatientInputCancerType = typeof patientInput.cancerType;
type _PatientInputNormalizesCancerType = Expect<
  Equal<PatientInputCancerType, "hepatocellular_carcinoma">
>;

const structurePayload = structurePatientPayloadSchema.parse({
  sourceText: patientInput.sourceText,
  manual: {
    age: patientInput.age,
    sex: patientInput.sex,
    cancerType: patientInput.cancerType,
    stage: patientInput.stage,
    treatmentDrugs: patientInput.treatmentDrugs,
  },
});

structuredPatientSchema.parse({
  age: 62,
  sex: "M",
  cancerType: "hepatocellular_carcinoma",
  diagnosisCode: "C22",
  stage: "III",
  treatmentDrugs: [{ rawName: "Sorafenib", normalizedName: "sorafenib" }],
  comorbidities: ["hypertension"],
  missingFields: [],
});

analysisFeatureFlagsSchema.parse({});
analyzePatientRequestSchema.parse({
  patientId: "PT-0001",
  drugName: "Sorafenib",
  condition: "hepatocellular carcinoma",
});
apiCallLogSchema.parse({
  apiName: "RxNorm",
  status: "success",
  httpStatus: 200,
  durationMs: 120,
});

evidenceItemSchema.parse({
  source: "RxNorm",
  sourceUrl: "https://rxnav.nlm.nih.gov/REST/rxcui.json",
  queryJson: { name: "sorafenib" },
  responseSummaryJson: { rxcui: "495881" },
  limitations: ["RxNorm은 한국 급여 일반명코드와 1:1 매칭을 보장하지 않는다."],
  retrievedAt: new Date().toISOString(),
});
trialCandidateSchema.parse({
  nctId: "NCT05123456",
  title: "Sorafenib + Pembrolizumab in Advanced HCC",
  status: "Recruiting",
  phases: ["Phase 2"],
  conditions: ["Hepatocellular Carcinoma"],
  interventions: ["Sorafenib"],
  locations: [{ country: "Korea, Republic of", facility: "Seoul National University Hospital" }],
  matchScore: 90,
});

reportGenerationRequestSchema.parse({
  analysisRunId: "00000000-0000-0000-0000-000000000000",
  reportType: "clinician_summary",
  tone: "clinician",
  length: "standard",
  showSources: true,
});
generatedReportSchema.parse({
  summary: ["근거 데이터 기반 AI 요약 [RxNorm]"],
  evidenceTable: [
    { source: "RxNorm", claim: "Sorafenib RxCUI 확인", limitation: "코드 매핑 한계" },
  ],
  limitations: ["진단, 처방, 치료 변경의 단독 근거로 사용할 수 없습니다."],
  recommendedNextChecks: ["의료진 또는 연구기관 확인 필요"],
  sourceIds: ["RxNorm"],
});

void structurePayload;

type _PatientSummaryHasSource = Expect<Equal<PatientSummary["dataSource"], PatientDataSource>>;

void listPatientSummaries;
void getPatientById;
void createPatientDraft;
