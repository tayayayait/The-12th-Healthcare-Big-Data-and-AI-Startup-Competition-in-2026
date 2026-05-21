import type { PubMedArticle } from "../clients/pubmed.ts";
import {
  getEvidenceProfile,
  getTreatmentAliases,
  type EvidenceCategory,
  type EvidenceProfile,
} from "./evidenceProfiles.ts";

export { getEvidenceProfile };
export type { EvidenceCategory, EvidenceProfile };

export interface EvidenceSelectionContext {
  profile: EvidenceProfile;
  category: EvidenceCategory;
  drugName?: string;
  stage?: string;
  patientAge?: number | null;
  currentYear?: number;
}

export interface EvidenceCandidate {
  article: PubMedArticle;
  score: number;
  matchReasons: string[];
  mismatchReasons: string[];
}

interface EvidenceCandidateScore extends EvidenceCandidate {
  excluded: boolean;
}

interface SelectionOptions {
  limit?: number;
}

const LOW_VALUE_PUBLICATION_TYPES = [
  "comment",
  "letter",
  "news",
  "newspaper article",
  "retracted publication",
];

const NON_HUMAN_TERMS = [
  "mice",
  "mouse",
  "murine",
  "rat",
  "rats",
  "xenograft",
  "cell line",
  "in vitro",
];

const HUMAN_TERMS = ["human", "humans", "patient", "patients", "adult", "adults"];
const PEDIATRIC_TERMS = ["child", "children", "adolescent", "adolescents", "pediatric", "paediatric"];
const ADULT_TERMS = ["adult", "adults", "aged", "elderly", "middle aged"];
const MIN_SELECTABLE_SCORE = 0.35;

export function selectEvidenceCandidates(
  articles: PubMedArticle[],
  context: EvidenceSelectionContext,
  options: SelectionOptions = {},
): EvidenceCandidate[] {
  const limit = options.limit ?? articles.length;

  return articles
    .map((article) => scoreEvidenceCandidate(article, context))
    .filter((candidate) => !candidate.excluded && candidate.score >= MIN_SELECTABLE_SCORE)
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return (b.article.year ?? 0) - (a.article.year ?? 0);
    })
    .slice(0, limit)
    .map(({ excluded: _excluded, ...candidate }) => candidate);
}

export function scoreEvidenceCandidate(
  article: PubMedArticle,
  context: EvidenceSelectionContext,
): EvidenceCandidateScore {
  const text = searchableText(article);
  const matchReasons: string[] = [];
  const mismatchReasons: string[] = [];

  const hardExclusion = getHardExclusionReason(article, context, text);
  if (hardExclusion) {
    return {
      article,
      score: 0,
      matchReasons,
      mismatchReasons: [hardExclusion],
      excluded: true,
    };
  }

  let score = 0;
  const conditionTerms = [
    ...context.profile.conditionAliases,
    ...context.profile.broaderConditionTerms,
  ];
  if (containsAnyTerm(text, conditionTerms)) {
    score += 0.3;
    matchReasons.push("condition_match");
  }

  const treatmentAliases = getTreatmentAliases(context.profile, context.drugName);
  if (context.category === "drug_therapy") {
    if (treatmentAliases.length > 0 && containsAnyTerm(text, treatmentAliases)) {
      score += 0.25;
      matchReasons.push("treatment_match");
    } else if (context.drugName) {
      score -= 0.12;
      mismatchReasons.push("treatment_not_found");
    }
  }

  if (containsAnyTerm(text, context.profile.categoryTerms[context.category] ?? [])) {
    score += 0.15;
    matchReasons.push("category_match");
  }

  const stageTerms = [...context.profile.stageTerms, context.stage ?? ""];
  if (containsAnyTerm(text, stageTerms)) {
    score += 0.15;
    matchReasons.push("stage_or_population_match");
  }

  const evidenceScore = evidenceLevelScore(article);
  score += evidenceScore;
  if (evidenceScore > 0) {
    matchReasons.push("evidence_level_match");
  }

  const recencyScore = recencyBonus(article.year, context.currentYear ?? new Date().getFullYear());
  score += recencyScore;
  if (recencyScore > 0) {
    matchReasons.push("recent_publication");
  }

  if (containsAnyTerm(text, context.profile.knownMismatchTerms)) {
    score -= 0.2;
    mismatchReasons.push("known_condition_mismatch");
  }

  return {
    article,
    score: clampScore(score),
    matchReasons,
    mismatchReasons,
    excluded: false,
  };
}

function getHardExclusionReason(
  article: PubMedArticle,
  context: EvidenceSelectionContext,
  text: string,
): string | undefined {
  if (!article.abstract.trim()) {
    return "missing_abstract";
  }

  const pubTypes = article.pubTypes.map((type) => type.toLowerCase());
  if (pubTypes.some((type) => LOW_VALUE_PUBLICATION_TYPES.some((blocked) => type.includes(blocked)))) {
    return "low_value_publication_type";
  }

  const hasNonHumanTerm = containsAnyTerm(text, NON_HUMAN_TERMS);
  const hasHumanTerm = containsAnyTerm(text, HUMAN_TERMS);
  if (hasNonHumanTerm && !hasHumanTerm) {
    return "non_human_only";
  }

  if (context.patientAge !== undefined && context.patientAge !== null && context.patientAge >= 18) {
    const pediatricOnly = containsAnyTerm(text, PEDIATRIC_TERMS) && !containsAnyTerm(text, ADULT_TERMS);
    if (pediatricOnly) {
      return "pediatric_only";
    }
  }

  const hasConditionMatch = containsAnyTerm(text, [
    ...context.profile.conditionAliases,
    ...context.profile.broaderConditionTerms,
  ]);
  if (!hasConditionMatch && containsAnyTerm(text, context.profile.knownMismatchTerms)) {
    return "condition_mismatch";
  }

  return undefined;
}

function evidenceLevelScore(article: PubMedArticle): number {
  const text = `${article.title} ${article.pubTypes.join(" ")}`.toLowerCase();
  if (text.includes("meta-analysis") || text.includes("systematic review")) {
    return 0.1;
  }
  if (text.includes("randomized controlled trial") || text.includes("randomized")) {
    return 0.09;
  }
  if (text.includes("clinical trial") || text.includes("guideline")) {
    return 0.07;
  }
  if (text.includes("cohort")) {
    return 0.05;
  }
  return 0.02;
}

function recencyBonus(year: number | null, currentYear: number): number {
  if (!year) {
    return 0;
  }
  const age = currentYear - year;
  if (age <= 2) {
    return 0.05;
  }
  if (age <= 5) {
    return 0.035;
  }
  if (age <= 10) {
    return 0.02;
  }
  return 0;
}

function searchableText(article: PubMedArticle): string {
  return [
    article.title,
    article.abstract,
    article.journal,
    ...article.pubTypes,
    ...article.meshTerms,
  ]
    .join(" ")
    .toLowerCase();
}

function containsAnyTerm(text: string, terms: string[]): boolean {
  return terms.some((term) => containsTerm(text, term));
}

function containsTerm(text: string, term: string): boolean {
  const normalizedTerm = term.trim().toLowerCase();
  if (!normalizedTerm) {
    return false;
  }
  return text.includes(normalizedTerm);
}

function clampScore(score: number): number {
  if (score < 0) {
    return 0;
  }
  if (score > 1) {
    return 1;
  }
  return Number(score.toFixed(4));
}
