export type ApplicabilityLevel = "direct" | "indirect" | "background" | "excluded";

interface PaperGuidance {
  pmid?: string;
  translatedTitle?: string;
  tldr?: string;
  keyFindings?: unknown;
  summary?: string;
  applicability?: string;
  applicabilityLevel?: string;
  applicabilityReason?: string;
  exclusionReason?: string;
  selectedForPatientGuide?: unknown;
  usedForRecommendations?: unknown;
}

interface CategoryGuidance {
  category?: string;
  overallSummary?: string;
  managementDirection?: string;
  recommendations?: unknown;
  papers?: PaperGuidance[];
}

interface GuidanceResponse {
  categories?: CategoryGuidance[];
}

interface LiteraturePaperLike {
  pmid?: string;
  translatedTitle?: string;
  tldr?: string;
  summary: string;
  applicability: string;
  applicabilityLevel?: ApplicabilityLevel;
  applicabilityReason?: string;
  exclusionReason?: string;
  selectedForPatientGuide?: boolean;
  usedForRecommendations?: boolean;
  keyFindings: string[];
  limitations: string[];
}

interface LiteratureCategoryResultLike {
  category: string;
  papers: LiteraturePaperLike[];
  overallSummary: string;
  managementDirection: string;
  recommendations: string[];
}

const INSUFFICIENT_DIRECT_EVIDENCE =
  "직접 적용 가능한 PubMed 근거가 부족합니다. 담당 의료진과 확인하세요.";
const FALLBACK_SUMMARY =
  "Gemini AI 해석이 지연되어 PubMed 후보 논문 정보만 우선 표시합니다.";
const FALLBACK_DIRECTION =
  "아래 논문은 PubMed 검색과 코드 기반 적합도 선별로 고른 후보입니다. 환자에게 직접 적용 가능한 결론으로 확정하지 말고 담당 의료진과 함께 원문과 초록을 확인하세요.";
const FALLBACK_TLDR =
  "Gemini 해석이 지연되어 PubMed 후보 논문 정보만 표시합니다.";

export function applyGeminiGuidanceToResults(
  guidance: GuidanceResponse,
  results: LiteratureCategoryResultLike[],
): void {
  for (const categoryGuidance of guidance.categories ?? []) {
    const category = stringValue(categoryGuidance.category);
    const result = results.find((item) => item.category === category);
    if (!result) {
      continue;
    }

    applyPaperGuidance(categoryGuidance.papers ?? [], result.papers);

    const hasUsablePaper = result.papers.some(
      (paper) =>
        (paper.applicabilityLevel === "direct" || paper.applicabilityLevel === "indirect") &&
        paper.selectedForPatientGuide !== false &&
        paper.usedForRecommendations !== false,
    );

    if (!hasUsablePaper) {
      result.overallSummary = INSUFFICIENT_DIRECT_EVIDENCE;
      result.managementDirection = INSUFFICIENT_DIRECT_EVIDENCE;
      result.recommendations = [];
      continue;
    }

    result.overallSummary = stringValue(categoryGuidance.overallSummary) ?? result.overallSummary;
    result.managementDirection =
      stringValue(categoryGuidance.managementDirection) ?? result.managementDirection;
    result.recommendations = compactStrings(categoryGuidance.recommendations).slice(0, 4);
  }
}

export function applyFallbackGuidanceToCategory(
  result: LiteratureCategoryResultLike,
  maxPapers: number,
  reason = FALLBACK_SUMMARY,
): void {
  const visibleLimit = Math.max(0, maxPapers);

  result.overallSummary = FALLBACK_SUMMARY;
  result.managementDirection = FALLBACK_DIRECTION;
  result.recommendations = [];

  result.papers.forEach((paper, index) => {
    if (index >= visibleLimit) {
      paper.selectedForPatientGuide = false;
      paper.usedForRecommendations = false;
      return;
    }

    paper.applicabilityLevel = "indirect";
    paper.selectedForPatientGuide = true;
    paper.usedForRecommendations = false;
    paper.tldr = paper.tldr || FALLBACK_TLDR;
    paper.summary = paper.summary || FALLBACK_TLDR;
    paper.applicability = paper.applicability || FALLBACK_DIRECTION;
    paper.applicabilityReason = paper.applicabilityReason || reason;
  });
}

export function normalizeGeminiGuidanceForCategory(
  guidance: GuidanceResponse,
  expectedCategory: string,
): GuidanceResponse {
  return {
    categories: (guidance.categories ?? []).map((categoryGuidance) => ({
      ...categoryGuidance,
      category: expectedCategory,
    })),
  };
}

export function hasGeminiPaperGuidance(guidance: GuidanceResponse): boolean {
  return (guidance.categories ?? []).some((categoryGuidance) =>
    (categoryGuidance.papers ?? []).some((paper) => Boolean(stringValue(paper.pmid))),
  );
}

export function hasVisiblePatientGuidePaper(result: LiteratureCategoryResultLike): boolean {
  return result.papers.some(
    (paper) =>
      (paper.applicabilityLevel === "direct" || paper.applicabilityLevel === "indirect") &&
      paper.selectedForPatientGuide !== false,
  );
}

function applyPaperGuidance(guidancePapers: PaperGuidance[], papers: LiteraturePaperLike[]): void {
  const paperByPmid = new Map(
    papers.flatMap((paper) => (paper.pmid ? [[paper.pmid, paper] as const] : [])),
  );

  for (const paperGuidance of guidancePapers) {
    const pmid = stringValue(paperGuidance.pmid);
    if (!pmid) {
      continue;
    }

    const paper = paperByPmid.get(pmid);
    if (!paper) {
      continue;
    }

    const level = normalizeApplicabilityLevel(paperGuidance.applicabilityLevel);
    paper.applicabilityLevel = level;
    paper.applicabilityReason =
      stringValue(paperGuidance.applicabilityReason) ?? paper.applicabilityReason;
    paper.exclusionReason = stringValue(paperGuidance.exclusionReason) ?? paper.exclusionReason;
    paper.applicability =
      normalizeApplicabilityText(paperGuidance.applicability, level) ?? paper.applicability;

    if (level === "excluded" || level === "background") {
      paper.selectedForPatientGuide = false;
      paper.usedForRecommendations = false;
      if (paper.exclusionReason && !paper.limitations.includes(paper.exclusionReason)) {
        paper.limitations = [...paper.limitations, paper.exclusionReason];
      }
      continue;
    }

    paper.selectedForPatientGuide = booleanValue(paperGuidance.selectedForPatientGuide, true);
    paper.usedForRecommendations = booleanValue(paperGuidance.usedForRecommendations, true);
    paper.translatedTitle = stringValue(paperGuidance.translatedTitle) ?? paper.translatedTitle;
    paper.tldr = stringValue(paperGuidance.tldr) ?? paper.tldr;
    paper.summary = stringValue(paperGuidance.summary) ?? paper.summary;
    paper.keyFindings = compactStrings(paperGuidance.keyFindings).slice(0, 3);
  }
}

export function normalizeApplicabilityLevel(value: unknown): ApplicabilityLevel {
  if (typeof value !== "string") {
    return "background";
  }

  const normalized = value.trim().toLowerCase();
  if (
    normalized === "direct" ||
    normalized === "indirect" ||
    normalized === "background" ||
    normalized === "excluded"
  ) {
    return normalized;
  }

  return "background";
}

function booleanValue(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function normalizeApplicabilityText(
  value: unknown,
  level: ApplicabilityLevel,
): string | undefined {
  const text = stringValue(value);
  if (!text) {
    return undefined;
  }

  if (isRawApplicabilityLevelText(text)) {
    return applicabilitySentence(level);
  }

  return text;
}

function isRawApplicabilityLevelText(value: string): boolean {
  const normalized = value.trim().toLowerCase().replace(/[.:;,\s]+$/g, "");
  return (
    normalized === "direct" ||
    normalized === "indirect" ||
    normalized === "background" ||
    normalized === "excluded"
  );
}

function applicabilitySentence(level: ApplicabilityLevel): string | undefined {
  if (level === "direct") {
    return "현재 환자 조건과 직접 관련된 근거입니다. 실제 적용은 담당 의료진과 원문을 확인해야 합니다.";
  }

  if (level === "indirect") {
    return "현재 환자 상태와 간접적으로 관련된 참고 근거입니다. 동일하게 적용하기 전 담당 의료진과 확인해야 합니다.";
  }

  if (level === "background") {
    return "환자 관리 방향을 이해하기 위한 배경 근거입니다. 직접 적용 가능성은 담당 의료진과 확인해야 합니다.";
  }

  return undefined;
}

function stringValue(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed || undefined;
}

function compactStrings(values: unknown): string[] {
  if (!Array.isArray(values)) {
    return [];
  }
  return values.flatMap((value) => {
    const text = stringValue(value);
    return text === undefined ? [] : [text];
  });
}
