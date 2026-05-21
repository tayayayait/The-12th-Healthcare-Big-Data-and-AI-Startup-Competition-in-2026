import type { PatientAnalysisView } from "../analysis/analysisResultModel.ts";
import type { EvidenceItem, EvidenceSource } from "../evidence/evidenceSchemas.ts";
import type { PatientSummary } from "../patients/patientRepository.ts";
import { SAFETY_NOTICE } from "../../lib/sample-patients.ts";
import type { GeneratedReport } from "./reportSchemas.ts";

export interface ReportEvidencePayload {
  source: EvidenceSource;
  retrievedAt: string;
  usableFields: string[];
  limitations: string[];
}

interface BuildFallbackGeneratedReportOptions {
  patient: PatientSummary;
  analysis: PatientAnalysisView;
}

interface RenderGeneratedReportOptions {
  patient: PatientSummary;
  report: GeneratedReport;
  showSources: boolean;
}

const dedupe = <T>(items: T[]) => [...new Set(items)];

const sourceTag = (source: EvidenceSource, showSources: boolean) =>
  showSources ? ` [${source}]` : "";

const formatSex = (sex: PatientSummary["sex"]) => {
  if (sex === "M") return "남";
  if (sex === "F") return "여";
  return "미상";
};

const firstRecord = (items: Array<Record<string, unknown>>) => items[0] ?? null;

const stringValue = (value: unknown) => (typeof value === "string" ? value : null);
const numberValue = (value: unknown) => (typeof value === "number" ? value : null);

export const buildReportEvidencePayload = (
  evidenceItems: EvidenceItem[],
): ReportEvidencePayload[] =>
  evidenceItems.map((item) => ({
    source: item.source,
    retrievedAt: item.retrievedAt,
    usableFields: Object.keys(item.responseSummaryJson).sort(),
    limitations: item.limitations,
  }));

export const buildFallbackGeneratedReport = ({
  patient,
  analysis,
}: BuildFallbackGeneratedReportOptions): GeneratedReport => {
  const evidenceBySource = new Map(analysis.evidenceItems.map((item) => [item.source, item]));
  const evidenceTable: GeneratedReport["evidenceTable"] = [];
  const summary: string[] = [];
  const recommendedNextChecks = ["환자 입력 정보와 원문 메모가 최신 상태인지 확인합니다."];

  const ncc = evidenceBySource.get("NCC");
  const nccRow = firstRecord(analysis.nccLiverDiagnosisStats);
  if (ncc && nccRow) {
    const diagnosis = stringValue(nccRow.statsTrgtNm) ?? patient.cancerType;
    const cohortCount = numberValue(nccRow.wholPtCntDnmvl);
    summary.push(
      cohortCount
        ? `${diagnosis} 관련 NCC 집계 자료가 확인되었고, 비교 기준 표본은 ${cohortCount.toLocaleString("ko-KR")}건입니다.`
        : `${diagnosis} 관련 NCC 집계 자료가 확인되었습니다.`,
    );
    evidenceTable.push({
      source: "NCC",
      claim: cohortCount
        ? `${diagnosis} 비교 집계 표본 ${cohortCount.toLocaleString("ko-KR")}건 확인`
        : `${diagnosis} 비교 집계 자료 확인`,
      limitation: ncc.limitations[0] ?? "집계 자료이며 환자 단위 예후 근거가 아닙니다.",
    });
  }

  const rxnorm = evidenceBySource.get("RxNorm");
  const rxcui = analysis.rxnorm.rxcuis[0];
  if (rxnorm && rxcui) {
    summary.push(
      `${patient.treatmentDrug}의 RxNorm 정규화 결과로 RxCUI ${rxcui}가 확인되었습니다.`,
    );
    evidenceTable.push({
      source: "RxNorm",
      claim: `${patient.treatmentDrug} 정규화 결과 RxCUI ${rxcui} 확인`,
      limitation: rxnorm.limitations[0] ?? "용어 정규화 결과이며 치료 효과 근거가 아닙니다.",
    });
  }

  const hira = evidenceBySource.get("HIRA_DRUG_INGREDIENT");
  const ingredient = firstRecord(analysis.hiraDrugIngredients);
  if (hira && ingredient) {
    const ingredientName = stringValue(ingredient.gnlNm) ?? patient.treatmentDrug;
    const dosage = [stringValue(ingredient.iqtyTxt), stringValue(ingredient.unit)]
      .filter(Boolean)
      .join(" ");
    summary.push(
      dosage
        ? `${ingredientName} 성분 정보와 ${dosage} 제형 정보가 HIRA에서 확인되었습니다.`
        : `${ingredientName} 성분 정보가 HIRA에서 확인되었습니다.`,
    );
    evidenceTable.push({
      source: "HIRA_DRUG_INGREDIENT",
      claim: dosage
        ? `${ingredientName} 성분 및 ${dosage} 제형 정보 확인`
        : `${ingredientName} 성분 정보 확인`,
      limitation: hira.limitations[0] ?? "급여 메타데이터이며 유효성 근거가 아닙니다.",
    });
  }

  const openFda = evidenceBySource.get("openFDA");
  if (openFda && analysis.adverseEventSignal) {
    const totalReports = analysis.adverseEventSignal.totalReports;
    const seriousReports = analysis.adverseEventSignal.seriousReportCount;
    summary.push(
      totalReports !== null
        ? `${patient.treatmentDrug} 관련 openFDA 자발 보고는 ${totalReports.toLocaleString("ko-KR")}건입니다.`
        : `${patient.treatmentDrug} 관련 openFDA 자발 보고 근거가 확인되었습니다.`,
    );
    evidenceTable.push({
      source: "openFDA",
      claim:
        totalReports !== null
          ? `자발 보고 ${totalReports.toLocaleString("ko-KR")}건, 중대 보고 ${
              seriousReports?.toLocaleString("ko-KR") ?? "미상"
            }건 확인`
          : "자발 보고 근거 확인",
      limitation:
        openFda.limitations[0] ?? "자발 보고 자료는 발생률이나 인과관계를 확정하지 않습니다.",
    });
    recommendedNextChecks.push(
      "openFDA 신호는 원인 판단이 아니므로 실제 임상 상태와 함께 재검토합니다.",
    );
  }

  const trials = evidenceBySource.get("ClinicalTrials");
  if (trials && analysis.trialCandidates.length > 0) {
    const topTrial = analysis.trialCandidates[0];
    summary.push(
      `${analysis.trialCandidates.length}건의 임상시험 후보가 확인되었고, 최상위 후보는 ${topTrial.nctId}입니다.`,
    );
    evidenceTable.push({
      source: "ClinicalTrials",
      claim: `${analysis.trialCandidates.length}건의 임상시험 후보 확인, 최상위 후보 ${topTrial.nctId}`,
      limitation:
        trials.limitations[0] ?? "모집 상태와 참여 가능성은 원문에서 다시 확인해야 합니다.",
    });
    recommendedNextChecks.push(
      "임상시험 후보의 최신 모집 상태와 실제 등록 가능성을 원문에서 확인합니다.",
    );
  }

  if (summary.length === 0) {
    summary.push("현재 저장된 근거만으로 자동 요약할 수 있는 항목이 없습니다.");
    recommendedNextChecks.push("분석을 다시 실행해 사용 가능한 근거가 생성되었는지 확인합니다.");
  }

  const limitations = dedupe([
    ...analysis.evidenceItems.flatMap((item) => item.limitations),
    "본 리포트는 진단, 처방, 치료 변경의 단독 근거로 사용할 수 없습니다.",
  ]);

  return {
    summary,
    evidenceTable,
    limitations,
    recommendedNextChecks,
    sourceIds: dedupe(evidenceTable.map((row) => row.source)),
  };
};

export const renderGeneratedReportMarkdown = ({
  patient,
  report,
  showSources,
}: RenderGeneratedReportOptions): string => {
  const summaryLines = report.summary.map((item) => `- ${item}`);
  const evidenceLines = report.evidenceTable.length
    ? report.evidenceTable.map(
        (row) => `- ${row.claim}${sourceTag(row.source, showSources)}\n  - 한계: ${row.limitation}`,
      )
    : ["- 확실한 정보 없음"];
  const limitationLines = report.limitations.length
    ? report.limitations.map((item) => `- ${item}`)
    : ["- 확실한 정보 없음"];
  const nextCheckLines = report.recommendedNextChecks.length
    ? report.recommendedNextChecks.map((item) => `- ${item}`)
    : ["- 확실한 정보 없음"];
  const sourceLines = report.sourceIds.length
    ? report.sourceIds.map((source) => `- ${source}`)
    : ["- 확실한 정보 없음"];

  return `# 환자 분석 리포트 — ${patient.id}

## 1. 환자 요약
- 환자 ID: ${patient.id}
- 암종/병기: ${patient.cancerType} ${patient.stage}
- 성별/나이: ${formatSex(patient.sex)} / ${patient.age}세
- 치료 약물: ${patient.treatmentDrug}

## 2. 입력 정보
${patient.sourceText || "확실한 정보 없음"}

## 3. 근거 기반 요약
${summaryLines.join("\n")}

## 4. 출처별 근거
${evidenceLines.join("\n")}

## 5. 데이터 한계
${limitationLines.join("\n")}

## 6. 다음 확인 항목
${nextCheckLines.join("\n")}

## 7. 데이터 출처
${sourceLines.join("\n")}

## 8. 제한 및 면책 문구
${SAFETY_NOTICE}`.trim();
};
