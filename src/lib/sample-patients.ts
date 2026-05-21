// 데모용 샘플 환자 데이터 (상세서 §1.2: PT-0001 형식)

export type AnalysisStatus =
  | "draft"
  | "structuring"
  | "structured"
  | "analyzing"
  | "partial_success"
  | "completed"
  | "failed";

export type RiskLevel = "low" | "moderate" | "high" | "unknown";

export interface SamplePatient {
  id: string;
  cancerType: string;
  cancerTypeCode: string;
  stage: string;
  age: number;
  sex: "M" | "F";
  treatmentDrug: string;
  treatmentDrugRx: string;
  treatmentPurpose: string;
  comorbidities: string[];
  analysisStatus: AnalysisStatus;
  lastAnalyzedAt: string;
  riskScore: number;
  sourceText: string;
}

export const SAMPLE_PATIENTS: SamplePatient[] = [
  {
    id: "PT-0001",
    cancerType: "간암",
    cancerTypeCode: "hepatocellular_carcinoma",
    stage: "III",
    age: 62,
    sex: "M",
    treatmentDrug: "Sorafenib",
    treatmentDrugRx: "495881",
    treatmentPurpose: "1차 치료",
    comorbidities: ["고혈압", "B형 간염"],
    analysisStatus: "completed",
    lastAnalyzedAt: "2026-05-18 14:20",
    riskScore: 58,
    sourceText:
      "62세 남성, 간세포암 III기. 만성 B형 간염 병력. Sorafenib 1차 치료 시작 예정. 고혈압 약물 복용 중.",
  },
  {
    id: "PT-0002",
    cancerType: "간암",
    cancerTypeCode: "hepatocellular_carcinoma",
    stage: "II",
    age: 58,
    sex: "F",
    treatmentDrug: "Lenvatinib",
    treatmentDrugRx: "1455099",
    treatmentPurpose: "1차 치료",
    comorbidities: ["당뇨"],
    analysisStatus: "completed",
    lastAnalyzedAt: "2026-05-18 11:05",
    riskScore: 34,
    sourceText: "58세 여성, 간세포암 BCLC B. 당뇨 병력. 렌비마 1차 치료 검토 중.",
  },
  {
    id: "PT-0003",
    cancerType: "간암",
    cancerTypeCode: "hepatocellular_carcinoma",
    stage: "IV",
    age: 71,
    sex: "M",
    treatmentDrug: "Atezolizumab + Bevacizumab",
    treatmentDrugRx: "1792776",
    treatmentPurpose: "1차 치료",
    comorbidities: ["고혈압", "신기능 저하"],
    analysisStatus: "partial_success",
    lastAnalyzedAt: "2026-05-17 16:42",
    riskScore: 78,
    sourceText:
      "71세 남성, 간세포암 IV기. 다발성 폐 전이. Atezo+Bev 검토. 신기능 저하로 용량 조절 필요.",
  },
];

export function getPatient(id: string): SamplePatient | undefined {
  return SAMPLE_PATIENTS.find((p) => p.id === id);
}

export function riskLevelOf(score: number | null): RiskLevel {
  if (score === null) return "unknown";
  if (score < 40) return "low";
  if (score < 70) return "moderate";
  return "high";
}

export const RISK_LABEL: Record<RiskLevel, string> = {
  low: "낮음",
  moderate: "주의",
  high: "높음",
  unknown: "확실한 정보 없음",
};

export const STATUS_LABEL: Record<AnalysisStatus, string> = {
  draft: "작성 중",
  structuring: "구조화 중",
  structured: "검토 필요",
  analyzing: "분석 중",
  partial_success: "일부 완료",
  completed: "완료",
  failed: "실패",
};

export const SAFETY_NOTICE = `본 결과는 공공데이터 및 입력 정보를 기반으로 생성된 의료진 참고용 정보입니다.
진단, 처방, 치료 변경의 단독 근거로 사용할 수 없습니다.
최종 판단은 담당 의료진의 임상적 검토가 필요합니다.`;
