/**
 * Gemini API 클라이언트
 * 의학 논문 분석 및 한국어 번역을 담당합니다.
 */

export interface GeminiLiteratureAnalysisRequest {
  cancerType: string;
  stage?: string;
  drugName?: string;
  category: string;
  papers: {
    pmid?: string;
    semanticScholarId?: string;
    title: string;
    abstract: string;
    evidenceLevel: string;
  }[];
}

export interface GeminiPaperAnalysis {
  pmid?: string;
  semanticScholarId?: string;
  translatedTitle?: string;
  tldr: string;
  keyFindings: string[];
  summary: string;
  applicability: string;
  applicabilityLevel?: "direct" | "indirect" | "background" | "excluded";
  applicabilityReason?: string;
  exclusionReason?: string;
  selectedForPatientGuide?: boolean;
  usedForRecommendations?: boolean;
}

export interface GeminiAnalysisResponse {
  overallSummary: string;
  recommendations: string[];
  papers: GeminiPaperAnalysis[];
}

export interface GeminiLiteratureBatchAnalysisRequest {
  cancerType: string;
  stage?: string;
  drugName?: string;
  comorbidities?: string[];
  categories: {
    category: string;
    categoryLabel: string;
    papers: {
      pmid?: string;
      title: string;
      abstract: string;
      journal: string;
      year?: number;
      evidenceLevel: string;
    }[];
  }[];
}

export interface GeminiLiteratureBatchCategoryAnalysis {
  category: string;
  overallSummary: string;
  managementDirection: string;
  recommendations: string[];
  papers: GeminiPaperAnalysis[];
}

export interface GeminiLiteratureBatchAnalysisResponse {
  categories: GeminiLiteratureBatchCategoryAnalysis[];
}

interface GeminiFetchOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  models?: readonly string[];
}

const LITERATURE_GEMINI_MODELS = [
  "gemini-3.1-pro-preview",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash-lite",
  "gemini-2.0-flash",
] as const;
const LITERATURE_RERANKER_RULES = `Reranker rules:
1. Return JSON only.
2. Write patient-facing fields in Korean.
3. Review all supplied papers in each category, then return only the papers most suitable for the patient-specific action guide, up to 5 papers per category.
4. For every returned paper, return the exact input PMID. Never invent PMIDs.
5. For every returned category, set category to the exact input category id, not the translated category label.
6. Set applicabilityLevel to exactly one of: direct | indirect | background | excluded.
7. Do not use excluded papers to create overallSummary, managementDirection, or recommendations.
8. Set selectedForPatientGuide=false and usedForRecommendations=false for excluded or background papers.
9. If a category has no direct or indirect paper, state that directly applicable PubMed evidence is insufficient instead of creating advice from excluded papers.
10. Do not invent survival rates, treatment effects, adverse-event rates, or clinical instructions not present in the supplied abstracts.
11. The output is not a simple paper summary. Convert the evidence into what this current patient and caregiver should understand, monitor, ask, or do next.
12. Never write raw applicability level words such as direct, indirect, background, or excluded in patient-facing fields. The applicability field must be a Korean sentence explaining why the paper does or does not fit this patient.
13. Keep category roles distinct:
    - diet: nutrition, calorie/protein intake, malnutrition, micronutrients, sarcopenia nutrition support.
    - lifestyle: physical activity, frailty, fatigue, sleep, alcohol/smoking avoidance, quality of life, caregiver-manageable routines.
    - drug_therapy: systemic therapy evidence, expected monitoring topics, adverse-effect vigilance, sequencing questions for the oncologist.
    - surgery: resection, transplantation, ablation, TACE/locoregional therapy, downstaging, and why surgery may or may not be realistic for the current stage.`;

export class GeminiApiError extends Error {
  readonly status: number;
  readonly body: string;
  readonly model: string;

  constructor(
    status: number,
    message: string,
    body: string,
    model: string,
  ) {
    super(message);
    this.name = "GeminiApiError";
    this.status = status;
    this.body = body;
    this.model = model;
  }
}

export function shouldRetryGeminiWithReducedInput(error: unknown): boolean {
  return !isGeminiCapacityError(error);
}

function isGeminiCapacityError(error: unknown): boolean {
  return (
    error instanceof GeminiApiError &&
    (error.status === 429 || error.status === 502 || error.status === 503)
  );
}

export async function analyzeLiteratureBatchWithGemini(
  request: GeminiLiteratureBatchAnalysisRequest,
  apiKey: string,
  options: GeminiFetchOptions = {},
): Promise<GeminiLiteratureBatchAnalysisResponse> {
  const models = options.models?.length ? options.models : LITERATURE_GEMINI_MODELS;
  const categoryText = request.categories
    .map((category) => {
      const papers = category.papers
        .map((paper, index) =>
          [
            `[논문 ${index + 1}]`,
            `PMID: ${paper.pmid ?? "N/A"}`,
            `제목: ${paper.title}`,
            `저널/연도: ${paper.journal || "N/A"} / ${paper.year ?? "N/A"}`,
            `근거수준: ${paper.evidenceLevel}`,
            `Abstract: ${paper.abstract ? paper.abstract.slice(0, 500) : "No abstract"}`,
          ].join("\n"),
        )
        .join("\n\n");

      return `카테고리: ${category.categoryLabel} (${category.category})\n${papers}`;
    })
    .join("\n\n---\n\n");

  const prompt = `당신은 근거 중심 의학(EBM) 종양학 자문가입니다.
아래 PubMed 논문 초록을 바탕으로 해당 환자에게 실제로 필요한 치료·관리 방향을 한국어로 정리하세요.
단순 번역이나 논문 요약이 아니라, 연구 결과가 이 환자의 의사결정과 생활 관리에 어떤 의미가 있는지 중심으로 해석하세요. 특히 제공된 동반질환(기저질환)이나 병기에 특별히 주의해야 할 사항이 있다면 반드시 포함하여 완전한 환자 맞춤형 가이드가 되도록 하세요.

환자 정보:
- 암종: ${request.cancerType}
- 병기: ${request.stage ?? "미기재"}
- 처방/관심 약물: ${request.drugName ?? "미기재"}
- 동반질환: ${request.comorbidities && request.comorbidities.length > 0 ? request.comorbidities.join(", ") : "미기재"}

논문 목록:
${categoryText}

작성 원칙:
1. 모든 출력은 한국어로 작성합니다. 원문 제목은 translatedTitle에 한국어로 번역합니다.
2. 논문에 없는 사실, 생존율, 치료효과 수치를 지어내지 않습니다.
3. overallSummary는 "논문들이 공통적으로 말하는 근거"를 2문장 이내로 씁니다.
4. managementDirection은 "이 환자에게 적용 가능한 치료·관리 방향"을 3~5문장으로 씁니다.
5. recommendations는 환자 또는 보호자가 다음 진료에서 확인하거나 실제로 관리해야 할 행동 항목으로 씁니다.
6. 약물 변경, 치료 시작/중단, 수술 여부처럼 의료진 판단이 필요한 내용은 반드시 "담당 의료진과 확인"으로 표현합니다.
7. 각 논문은 PMID로 매칭할 수 있게 입력 PMID를 그대로 반환합니다.
8. JSON 외 텍스트를 출력하지 않습니다.`;

  let lastCapacityError: GeminiApiError | undefined;
  let lastTransientError: unknown;

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    let response: Response;

    try {
      response = await fetchGeminiWithTimeout(
        url,
        buildLiteratureGeminiRequestInit(request, categoryText),
        options,
      );
    } catch (error) {
      if (isGeminiTimeoutError(error)) {
        lastTransientError = error;
        continue;
      }
      throw error;
    }

    if (!response.ok) {
      const errorText = await response.text();
      const error = new GeminiApiError(
        response.status,
        `Gemini API Error: ${response.status} - ${errorText}`,
        errorText,
        model,
      );

      if (isGeminiCapacityError(error)) {
        lastCapacityError = error;
        continue;
      }

      throw error;
    }

    const data = await response.json();
    const contentText = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!contentText) {
      throw new Error(`No literature guidance generated by Gemini model ${model}`);
    }

    return JSON.parse(stripJsonFence(contentText)) as GeminiLiteratureBatchAnalysisResponse;
  }

  throw lastCapacityError ?? lastTransientError ?? new Error("No Gemini literature model was available.");
}

function isGeminiTimeoutError(error: unknown): boolean {
  return error instanceof Error && error.message.includes("Gemini literature analysis timed out");
}

function buildLiteratureGeminiRequestInit(
  request: GeminiLiteratureBatchAnalysisRequest,
  categoryText: string,
): RequestInit {
  return {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: buildLiteratureRerankerPrompt(request, categoryText) }],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            categories: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  category: { type: "STRING" },
                  overallSummary: { type: "STRING" },
                  managementDirection: { type: "STRING" },
                  recommendations: {
                    type: "ARRAY",
                    items: { type: "STRING" },
                  },
                  papers: {
                    type: "ARRAY",
                    items: {
                      type: "OBJECT",
                      properties: {
                        pmid: { type: "STRING" },
                        translatedTitle: { type: "STRING" },
                        tldr: { type: "STRING" },
                        keyFindings: {
                          type: "ARRAY",
                          items: { type: "STRING" },
                        },
                        summary: { type: "STRING" },
                        applicability: { type: "STRING" },
                        applicabilityLevel: { type: "STRING" },
                        applicabilityReason: { type: "STRING" },
                        exclusionReason: { type: "STRING" },
                        selectedForPatientGuide: { type: "BOOLEAN" },
                        usedForRecommendations: { type: "BOOLEAN" },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    }),
  };
}

function buildLiteratureRerankerPrompt(
  request: GeminiLiteratureBatchAnalysisRequest,
  categoryText: string,
): string {
  return `You are an evidence-based oncology literature reranker and Korean patient-guide writer.
Your goal is to turn the supplied PubMed evidence into a patient-specific action guide for the current liver cancer patient. This is not a simple paper summary.

Patient:
- Cancer type: ${request.cancerType}
- Stage: ${request.stage ?? "not provided"}
- Treatment/drug: ${request.drugName ?? "not provided"}
- Comorbidities: ${
    request.comorbidities && request.comorbidities.length > 0
      ? request.comorbidities.join(", ")
      : "not provided"
  }

Candidate PubMed records:
${categoryText}

${LITERATURE_RERANKER_RULES}`;
}

async function fetchGeminiWithTimeout(
  url: string,
  init: RequestInit,
  options: GeminiFetchOptions,
): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? 25000;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await (options.fetchImpl ?? fetch)(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Gemini literature analysis timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function stripJsonFence(text: string): string {
  return text
    .replace(/^```json/m, "")
    .replace(/```$/m, "")
    .trim();
}

export async function analyzeLiteratureWithGemini(
  request: GeminiLiteratureAnalysisRequest,
  apiKey: string,
): Promise<GeminiAnalysisResponse> {
  const model = "gemini-3.1-pro-preview"; // 또는 gemini-1.5-pro
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const abstracts = request.papers
    .map(
      (p, i) =>
        `[논문 ${i + 1}] ID: ${p.pmid ?? p.semanticScholarId ?? "N/A"}\n제목: ${p.title}\n초록: ${
          p.abstract ? p.abstract.substring(0, 1000) : "초록 없음"
        }\n현재분류된 근거수준: ${p.evidenceLevel}`,
    )
    .join("\n\n");

  const prompt = `당신은 세계 최고 수준의 근거 중심 의학(EBM) 종양학 전문의이자 환자 소통 전문가입니다.
아래 논문 초록들을 분석하여, 환자가 일상 생활에서 어떻게 실천해야 하는지 종합적인 가이드를 작성해주세요.

**환자 정보:**
- 암종: ${request.cancerType}
- 병기: ${request.stage ?? "미기재"}
- 처방/관심 약물: ${request.drugName ?? "미기재"}

**분석 분야 카테고리:** ${request.category}

**논문 초록 목록:**
${abstracts}

**지시사항 (반드시 지킬 것):**
1. **언어**: 모든 출력은 자연스럽고 이해하기 쉬운 **한국어**로 작성하세요. (단, 약물명 등 고유명사는 괄호 안에 영문을 병기해도 됨)
2. **환자 친화적 요약**: 의학 용어를 너무 어렵지 않게 풀어서 설명하세요.
3. \`overallSummary\`: 이 분야(식단, 생활습관 등)에 대해 이 환자가 알아야 할 종합적인 요약을 3-4문장으로 작성하세요.
4. \`recommendations\`: 논문 근거를 바탕으로 환자가 즉각적으로 실천할 수 있거나 주의해야 할 구체적인 권고사항을 2-3가지 도출하세요.
5. \`papers\`: 제공된 각 논문에 대해 다음을 작성하세요:
   - \`tldr\`: 논문의 핵심 결론을 1문장으로 요약 (한국어)
   - \`keyFindings\`: 논문에서 발견된 주요 사실 1-2가지 (한국어)
   - \`summary\`: 논문의 내용 2-3문장 요약 (한국어)
   - \`applicability\`: 이 논문의 결과가 현재 환자에게 어느 정도 적용 가능하며 어떤 의미를 갖는지 1-2문장으로 설명 (한국어)
6. 데이터베이스 오류나 정보가 부족한 논문이 있다면 억지로 지어내지 말고 "정보 부족"이라고 명시하세요.
7. 반드시 아래의 JSON 스키마 구조에 맞게 순수 JSON 텍스트만 반환하세요. (마크다운 백틱이나 다른 텍스트를 포함하지 마세요)

**출력 형식 (JSON):**
{
  "overallSummary": "종합 요약...",
  "recommendations": ["권고 1", "권고 2"],
  "papers": [
    {
      "pmid": "제공된 pmid가 있다면 그대로 기재",
      "semanticScholarId": "제공된 semanticScholarId가 있다면 그대로 기재",
      "tldr": "...",
      "keyFindings": ["...", "..."],
      "summary": "...",
      "applicability": "..."
    }
  ]
}`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.2, // 사실 기반 요약을 위해 낮춤
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini API Error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    const contentText = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!contentText) {
      throw new Error("No content generated by Gemini");
    }

    // JSON 파싱 (안전 장치 추가)
    const jsonStr = contentText
      .replace(/^```json/m, "")
      .replace(/```$/m, "")
      .trim();
    const result: GeminiAnalysisResponse = JSON.parse(jsonStr);

    return result;
  } catch (error) {
    console.error("Gemini analysis error:", error);
    throw error;
  }
}

export interface GeminiTrialAnalysisRequest {
  cancerType: string;
  stage?: string;
  drugName?: string;
  trials: {
    nctId: string;
    title: string;
    officialTitle?: string;
    status?: string;
    phases?: string[];
    conditions: string[];
    interventions: string[];
    locations?: Array<{
      country: string;
      facility?: string;
      city?: string;
      status?: string;
    }>;
    matchScore?: number;
    briefSummary?: string;
    detailedDescription?: string;
    eligibilityCriteria?: string;
    studyType?: string;
    allocation?: string;
    interventionModel?: string;
    primaryPurpose?: string;
    masking?: string;
    enrollmentCount?: number;
    enrollmentType?: string;
    sex?: string;
    minimumAge?: string;
    maximumAge?: string;
    healthyVolunteers?: boolean;
    startDate?: string;
    primaryCompletionDate?: string;
    resultsAvailable?: boolean;
    outcomeMeasures?: Array<{
      type?: string;
      title: string;
      description?: string;
      timeFrame?: string;
      paramType?: string;
      unitOfMeasure?: string;
      measurements: Array<{
        groupTitle?: string;
        denominator?: string;
        value?: string;
        lowerLimit?: string;
        upperLimit?: string;
        categoryTitle?: string;
        classTitle?: string;
      }>;
    }>;
    adverseEventGroups?: Array<{
      title: string;
      seriousNumAffected?: number;
      seriousNumAtRisk?: number;
      otherNumAffected?: number;
      otherNumAtRisk?: number;
    }>;
  }[];
}

export interface GeminiTrialAnalysisResult {
  nctId: string;
  summaryKo: string;
  recommendationRationale: string;
  resultSummaryKo?: string;
  resultDetailKo?: string;
}

export interface GeminiTrialAnalysisResponse {
  results: GeminiTrialAnalysisResult[];
}

const truncateForPrompt = (value: string | undefined, maxLength: number): string =>
  value && value.trim() ? value.trim().slice(0, maxLength) : "확실한 정보 없음";

const optionalLine = (label: string, value: unknown): string => {
  if (value === undefined || value === null) {
    return `${label}: 확실한 정보 없음`;
  }
  if (Array.isArray(value)) {
    return `${label}: ${value.length > 0 ? value.join(", ") : "확실한 정보 없음"}`;
  }
  if (typeof value === "boolean") {
    return `${label}: ${value ? "예" : "아니오"}`;
  }
  const text = String(value).trim();
  return `${label}: ${text || "확실한 정보 없음"}`;
};

const formatOutcomeMeasurements = (
  measurements: NonNullable<
    GeminiTrialAnalysisRequest["trials"][number]["outcomeMeasures"]
  >[number]["measurements"],
): string => {
  if (measurements.length === 0) {
    return "측정값: 확실한 정보 없음";
  }

  return measurements
    .slice(0, 6)
    .map((measurement) => {
      const value = measurement.value ?? "확실한 정보 없음";
      const interval =
        measurement.lowerLimit || measurement.upperLimit
          ? ` (${measurement.lowerLimit ?? "?"}~${measurement.upperLimit ?? "?"})`
          : "";
      const denominator = measurement.denominator ? ` / 대상 ${measurement.denominator}명` : "";
      const group = measurement.groupTitle ? `${measurement.groupTitle}: ` : "";
      const category = [measurement.classTitle, measurement.categoryTitle]
        .filter(Boolean)
        .join(" - ");
      return `- ${group}${category ? `${category} ` : ""}${value}${interval}${denominator}`;
    })
    .join("\n");
};

const formatOutcomeMeasures = (
  outcomes: GeminiTrialAnalysisRequest["trials"][number]["outcomeMeasures"],
): string => {
  if (!outcomes || outcomes.length === 0) {
    return "결과 지표: 확실한 정보 없음";
  }

  return outcomes
    .slice(0, 4)
    .map(
      (outcome, index) => `[결과 지표 ${index + 1}]
종류: ${outcome.type ?? "확실한 정보 없음"}
제목: ${outcome.title}
기간: ${outcome.timeFrame ?? "확실한 정보 없음"}
측정 방식: ${outcome.paramType ?? "확실한 정보 없음"}
단위: ${outcome.unitOfMeasure ?? "확실한 정보 없음"}
설명: ${truncateForPrompt(outcome.description, 700)}
${formatOutcomeMeasurements(outcome.measurements)}`,
    )
    .join("\n");
};

const formatAdverseEventGroups = (
  groups: GeminiTrialAnalysisRequest["trials"][number]["adverseEventGroups"],
): string => {
  if (!groups || groups.length === 0) {
    return "이상사례 요약: 확실한 정보 없음";
  }

  return groups
    .slice(0, 4)
    .map((group) => {
      const serious =
        group.seriousNumAffected !== undefined && group.seriousNumAtRisk !== undefined
          ? `중대한 이상사례 ${group.seriousNumAffected}/${group.seriousNumAtRisk}명`
          : "중대한 이상사례 확실한 정보 없음";
      const other =
        group.otherNumAffected !== undefined && group.otherNumAtRisk !== undefined
          ? `기타 이상사례 ${group.otherNumAffected}/${group.otherNumAtRisk}명`
          : "기타 이상사례 확실한 정보 없음";
      return `- ${group.title}: ${serious}, ${other}`;
    })
    .join("\n");
};

export async function analyzeClinicalTrialsWithGemini(
  request: GeminiTrialAnalysisRequest,
  apiKey: string,
): Promise<GeminiTrialAnalysisResponse> {
  const model = "gemini-3.1-pro-preview";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const trialsText = request.trials
    .map(
      (t) => `[임상시험 NCT ID]: ${t.nctId}
제목: ${t.title}
공식 제목: ${t.officialTitle ?? "확실한 정보 없음"}
${optionalLine("모집 상태", t.status)}
${optionalLine("임상 단계", t.phases)}
대상 질환: ${t.conditions.join(", ") || "확실한 정보 없음"}
중재/약물: ${t.interventions.join(", ") || "확실한 정보 없음"}
기관/국가: ${
        t.locations && t.locations.length > 0
          ? t.locations
              .slice(0, 5)
              .map((location) =>
                [location.facility, location.city, location.country].filter(Boolean).join(" / "),
              )
              .join("; ")
          : "확실한 정보 없음"
      }
${optionalLine("후보점수", t.matchScore)}
${optionalLine("연구 종류", t.studyType)}
${optionalLine("배정 방식", t.allocation)}
${optionalLine("중재 모델", t.interventionModel)}
${optionalLine("주요 목적", t.primaryPurpose)}
${optionalLine("눈가림", t.masking)}
${optionalLine("등록 규모", t.enrollmentCount)}
${optionalLine("등록 규모 유형", t.enrollmentType)}
${optionalLine("성별 조건", t.sex)}
${optionalLine("최소 연령", t.minimumAge)}
${optionalLine("최대 연령", t.maximumAge)}
${optionalLine("건강한 자원자 포함", t.healthyVolunteers)}
${optionalLine("시작일", t.startDate)}
${optionalLine("주요 완료일", t.primaryCompletionDate)}
간단 설명: ${truncateForPrompt(t.briefSummary, 1200)}
상세 설명: ${truncateForPrompt(t.detailedDescription, 1200)}
참여 기준 원문: ${truncateForPrompt(t.eligibilityCriteria, 2200)}
${optionalLine("결과 게시 여부", t.resultsAvailable)}
${formatOutcomeMeasures(t.outcomeMeasures)}
${formatAdverseEventGroups(t.adverseEventGroups)}`,
    )
    .join("\n\n");

  const prompt = `당신은 근거 중심 의학(EBM)에 익숙한 종양학 전문의이자 환자 설명문 작성자입니다.
아래 ClinicalTrials.gov 구조화 원문 데이터를 바탕으로, 환자와 보호자가 이해할 수 있는 한국어 요약을 작성하세요.

**환자 정보:**
- 암종: ${request.cancerType}
- 병기: ${request.stage ?? "미기재"}
- 처방/관심 약물: ${request.drugName ?? "미기재"}

**분석 대상 임상시험:**
${trialsText}

**지시사항 (반드시 지킬 것):**
1. 제공된 ClinicalTrials.gov 데이터에 없는 사실은 만들지 마세요. 불명확하면 "확실한 정보 없음" 또는 "원문 확인 필요"라고 쓰세요.
2. \`summaryKo\`: 링크 내용을 읽지 않은 사용자가 이해할 수 있도록 연구 목적, 대상 환자, 치료/비교군, 연구 단계 또는 모집 상태를 2~3문장으로 요약하세요.
3. \`recommendationRationale\`: "왜 이 후보가 화면에 표시됐는지"와 "담당의에게 확인할 핵심 질문"을 1~2문장으로 작성하세요.
4. 결과 게시 여부가 true이고 결과 지표가 있으면 \`resultSummaryKo\`와 \`resultDetailKo\`를 작성하세요.
   - \`resultSummaryKo\`: "어떤 환자에게 어떤 치료를 했고, 주요 결과가 어떻게 나왔다"를 2~3문장으로 작성하세요.
   - \`resultDetailKo\`: 주요 수치, 기간, 군별 차이, 이상사례를 사용자가 이해할 수 있게 2~4문장으로 설명하세요.
5. 결과가 없거나 결과 지표가 비어 있으면 \`resultSummaryKo\`와 \`resultDetailKo\`는 "ClinicalTrials.gov에 결과 수치가 게시되지 않았습니다."라고 작성하세요.
6. 참여 가능 여부, 치료 효과, 안전성, 비용, 배정을 확정하지 마세요. 반드시 후보 탐색용임을 드러내세요.
7. 환자에게 직접 참여를 권유하는 표현을 쓰지 마세요. "추천"보다 "검토 후보", "상담할 항목"처럼 표현하세요.
8. 반드시 아래 JSON 스키마 구조에 맞게 순수 JSON 텍스트만 반환하세요. 마크다운 백틱이나 다른 텍스트는 포함하지 마세요.

**출력 형식 (JSON):**
{
  "results": [
    {
      "nctId": "해당 임상시험의 NCT ID",
      "summaryKo": "ClinicalTrials.gov 링크 내용 기반 한국어 요약",
      "recommendationRationale": "이 환자 화면에 표시된 이유와 담당의에게 확인할 점",
      "resultSummaryKo": "임상시험 결과 요약 또는 결과 미게시 문구",
      "resultDetailKo": "주요 수치와 해석 또는 결과 미게시 문구"
    }
  ]
}`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini API Error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    const contentText = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!contentText) {
      throw new Error("No content generated by Gemini for clinical trials");
    }

    const jsonStr = contentText
      .replace(/^```json/m, "")
      .replace(/```$/m, "")
      .trim();
    const result: GeminiTrialAnalysisResponse = JSON.parse(jsonStr);

    return result;
  } catch (error) {
    console.error("Gemini trial analysis error:", error);
    throw error;
  }
}
