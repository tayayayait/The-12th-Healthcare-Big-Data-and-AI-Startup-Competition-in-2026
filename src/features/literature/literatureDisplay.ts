import type { ApplicabilityLevel, LiteraturePaper } from "./literatureSchemas.ts";

export interface PaperGuideInterpretation {
  summary?: string;
  keyFindings: string[];
  applicability?: string;
  hasInterpretation: boolean;
}

const DELAYED_AI_MARKERS = [
  "Gemini 해석이 지연되어 PubMed 후보 논문 정보만 표시합니다.",
  "Gemini AI 해석이 지연되어 PubMed 후보 논문 정보만 우선 표시합니다.",
  "아래 논문은 PubMed 검색과 코드 기반 적합도 선별로 고른 후보입니다.",
];

const RAW_APPLICABILITY_LEVELS = new Set<ApplicabilityLevel>([
  "direct",
  "indirect",
  "background",
  "excluded",
]);

export function getPaperDisplayTitle(paper: LiteraturePaper): string {
  return (
    cleanText(paper.translatedTitle) ||
    cleanText(paper.title) ||
    getDisplaySummary(paper) ||
    "한국어 해석 준비 중"
  );
}

export function getPaperGuideInterpretation(paper: LiteraturePaper): PaperGuideInterpretation {
  const summary = getDisplaySummary(paper);
  const keyFindings = (paper.keyFindings ?? []).filter(isDisplayableAiText);
  const applicability = getDisplayApplicability(paper);

  return {
    summary,
    keyFindings,
    applicability,
    hasInterpretation: Boolean(summary || keyFindings.length > 0 || applicability),
  };
}

function getDisplaySummary(paper: LiteraturePaper): string | undefined {
  return firstDisplayableText([paper.tldr, paper.summary]);
}

function getDisplayApplicability(paper: LiteraturePaper): string | undefined {
  const raw = cleanText(paper.applicability);
  if (!raw || isDelayedAiText(raw)) {
    return undefined;
  }

  const rawLevel = getRawApplicabilityLevel(raw);
  if (rawLevel) {
    return getApplicabilityFallbackSentence(paper.applicabilityLevel ?? rawLevel);
  }

  return raw;
}

function firstDisplayableText(values: Array<string | undefined>): string | undefined {
  return values.map(cleanText).find((value): value is string => Boolean(value && isDisplayableAiText(value)));
}

function isDisplayableAiText(value: string): boolean {
  return !isDelayedAiText(value) && !getRawApplicabilityLevel(value);
}

function isDelayedAiText(value: string): boolean {
  return DELAYED_AI_MARKERS.some((marker) => value.includes(marker));
}

function getRawApplicabilityLevel(value: string): ApplicabilityLevel | undefined {
  const normalized = value.trim().toLowerCase().replace(/[.:;,\s]+$/g, "");
  return RAW_APPLICABILITY_LEVELS.has(normalized as ApplicabilityLevel)
    ? (normalized as ApplicabilityLevel)
    : undefined;
}

function getApplicabilityFallbackSentence(level: ApplicabilityLevel): string | undefined {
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

function cleanText(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed || undefined;
}
