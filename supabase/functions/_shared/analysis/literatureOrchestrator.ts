import {
  buildPubMedQuery,
  fetchPubMedArticles,
  searchPubMed,
  type PubMedArticle,
} from "../clients/pubmed.ts";
import {
  analyzeLiteratureBatchWithGemini,
  shouldRetryGeminiWithReducedInput,
} from "../clients/gemini.ts";
import {
  getEvidenceProfile,
  selectEvidenceCandidates,
  type EvidenceCandidate,
} from "../evidence/evidenceSelection.ts";
import {
  applyFallbackGuidanceToCategory,
  applyGeminiGuidanceToResults,
  hasGeminiPaperGuidance,
  hasVisiblePatientGuidePaper,
  normalizeGeminiGuidanceForCategory,
} from "../evidence/geminiGuidance.ts";
import { buildGeminiCategoryAnalysisRequests } from "../evidence/literatureGeminiBatching.ts";
import {
  resolvePubMedCandidatePoolSize,
} from "../evidence/literatureCandidatePolicy.ts";
import {
  CATEGORY_LABELS,
  EVIDENCE_LEVEL_RANK,
  type EvidenceLevel,
  type LiteratureCategoryResult,
  type LiteraturePaper,
  type ParsedLiteratureSearchRequest,
} from "./literatureSchemas.ts";

interface OrchestratorEnv {
  ncbiApiKey?: string;
  geminiApiKey?: string;
}

const PUBMED_DELAY_WITH_KEY_MS = 120;
const PUBMED_DELAY_WITHOUT_KEY_MS = 380;
const PUBMED_TIMEOUT_MS = 12000;
const GEMINI_TIMEOUT_MS = 60000;

export async function orchestrateLiteratureSearch(
  request: ParsedLiteratureSearchRequest,
  env: OrchestratorEnv,
): Promise<{
  results: LiteratureCategoryResult[];
  errors: string[];
}> {
  const { cancerType, drugName, categories, maxResultsPerCategory } = request;
  const results: LiteratureCategoryResult[] = [];
  const errors: string[] = [];
  const pubMedDelayMs = env.ncbiApiKey ? PUBMED_DELAY_WITH_KEY_MS : PUBMED_DELAY_WITHOUT_KEY_MS;
  const evidenceProfile = getEvidenceProfile(cancerType);
  const pubMedCandidatePoolSize = resolvePubMedCandidatePoolSize(maxResultsPerCategory);

  for (const category of categories) {
    try {
      const pmQuery = buildPubMedQuery({ cancerType, drugName, category });
      const pmSearchOptions: Parameters<typeof searchPubMed>[0] = {
        query: pmQuery,
        maxResults: pubMedCandidatePoolSize,
        sortBy: "relevance",
        apiKey: env.ncbiApiKey,
        timeoutMs: PUBMED_TIMEOUT_MS,
      };

      if (request.recentYears) {
        const startYear = new Date().getFullYear() - request.recentYears + 1;
        pmSearchOptions.minDate = `${startYear}/01/01`;
      }

      let pmidsToFetch: string[] = [];
      let totalFound = 0;

      try {
        const pmSearch = await searchPubMed(pmSearchOptions);
        pmidsToFetch = pmSearch.pmids;
        totalFound = pmSearch.totalCount;
      } catch (e) {
        errors.push(`PubMed search failed for ${CATEGORY_LABELS[category]}: ${String(e)}`);
      }

      let pmArticles: PubMedArticle[] = [];
      if (pmidsToFetch.length > 0) {
        await delay(pubMedDelayMs);
        try {
          pmArticles = await fetchPubMedArticles(pmidsToFetch, {
            apiKey: env.ncbiApiKey,
            timeoutMs: PUBMED_TIMEOUT_MS,
          });
        } catch (e) {
          errors.push(`PubMed fetch failed for ${CATEGORY_LABELS[category]}: ${String(e)}`);
        }
      }

      const selectedCandidates = selectEvidenceCandidates(
        pmArticles,
        {
          profile: evidenceProfile,
          category,
          drugName,
          stage: request.stage,
          patientAge: request.patientAge,
        },
        { limit: pubMedCandidatePoolSize },
      );
      const papers = mapPubMedArticles(selectedCandidates);

      papers.sort((a, b) => {
        const rankA = EVIDENCE_LEVEL_RANK[a.evidenceLevel] ?? 99;
        const rankB = EVIDENCE_LEVEL_RANK[b.evidenceLevel] ?? 99;
        if (rankA !== rankB) return rankA - rankB;
        return (b.year ?? 0) - (a.year ?? 0);
      });

      const overallSummary = "";
      const recommendations: string[] = [];

      results.push({
        category,
        papers,
        overallSummary,
        managementDirection: "",
        recommendations,
        searchQuery: pmQuery,
        totalFound: Math.max(totalFound, papers.length),
      });
    } catch (error) {
      errors.push(`Unexpected error processing category ${category}: ${String(error)}`);
    }

    await delay(pubMedDelayMs);
  }

  results.sort((a, b) => categories.indexOf(a.category) - categories.indexOf(b.category));
  await enrichWithGeminiGuidance(request, results, env, errors);

  return { results, errors };
}

async function enrichWithGeminiGuidance(
  request: ParsedLiteratureSearchRequest,
  results: LiteratureCategoryResult[],
  env: OrchestratorEnv,
  errors: string[],
): Promise<void> {
  if (!env.geminiApiKey) {
    for (const result of results) {
      applyFallbackGuidanceToCategory(
        result,
        request.maxResultsPerCategory,
        "Gemini API key is not configured.",
      );
    }
    return;
  }

  const categoryRequests = buildGeminiCategoryAnalysisRequests(request, results, {
    categoryLabels: CATEGORY_LABELS,
  });

  if (categoryRequests.length === 0) {
    return;
  }

  const resultByCategory = new Map(results.map((result) => [result.category, result] as const));
  const guidanceResponses: Array<{
    guidance: Awaited<ReturnType<typeof analyzeLiteratureBatchWithGemini>>;
    result: LiteratureCategoryResult;
  }> = [];

  await Promise.all(
    categoryRequests.map(async (categoryRequest) => {
      const category = categoryRequest.categories[0]?.category;
      const result = category ? resultByCategory.get(category) : undefined;

      if (!category || !result) {
        return;
      }

      let guidance: Awaited<ReturnType<typeof analyzeLiteratureBatchWithGemini>>;

      try {
        guidance = await analyzeLiteratureBatchWithGemini(
          categoryRequest,
          env.geminiApiKey,
          { timeoutMs: GEMINI_TIMEOUT_MS },
        );
      } catch (firstError) {
        console.warn(`Gemini guidance failed for ${category}:`, firstError);
        if (!shouldRetryGeminiWithReducedInput(firstError)) {
          applyFallbackGuidanceToCategory(
            result,
            request.maxResultsPerCategory,
            `Gemini guidance capacity error for ${category}: ${String(firstError)}`,
          );
          errors.push(
            `Gemini AI 논문 해석이 ${CATEGORY_LABELS[category] ?? category} 분야에서 일시적 수요 초과로 실패해 PubMed 후보 논문만 표시합니다.`,
          );
          return;
        }

        console.warn(`Retrying Gemini guidance for ${category} with reduced input.`);
        const reducedCategoryRequest = {
          ...categoryRequest,
          categories: categoryRequest.categories.map((categoryInput) => ({
            ...categoryInput,
            papers: categoryInput.papers.slice(0, 2).map((paper) => ({
              ...paper,
              abstract: paper.abstract ? paper.abstract.slice(0, 180) : "No abstract",
            })),
          })),
        };

        try {
          guidance = await analyzeLiteratureBatchWithGemini(
            reducedCategoryRequest,
            env.geminiApiKey,
            { timeoutMs: GEMINI_TIMEOUT_MS },
          );
        } catch (error) {
          console.warn(`Gemini guidance failed for ${category} after retry:`, error);
          applyFallbackGuidanceToCategory(
            result,
            request.maxResultsPerCategory,
            `Gemini guidance failed for ${category}: ${String(error)}`,
          );
          errors.push(
            `Gemini AI 논문 해석이 ${CATEGORY_LABELS[category] ?? category} 분야에서 지연되어 PubMed 후보 논문만 표시합니다.`,
          );
          return;
        }
      }

      const normalizedGuidance = normalizeGeminiGuidanceForCategory(guidance, category);
      if (!hasGeminiPaperGuidance(normalizedGuidance)) {
        applyFallbackGuidanceToCategory(
          result,
          request.maxResultsPerCategory,
          `Gemini returned no paper guidance for ${category}.`,
        );
        errors.push(
          `Gemini AI 논문 해석이 ${CATEGORY_LABELS[category] ?? category} 분야에서 비어 있어 PubMed 후보 논문만 표시합니다.`,
        );
        return;
      }

      guidanceResponses.push({ guidance: normalizedGuidance, result });
    }),
  );

  for (const { guidance, result } of guidanceResponses) {
    try {
      applyGeminiGuidanceToResults(guidance, [result]);
      if (!hasVisiblePatientGuidePaper(result)) {
        applyFallbackGuidanceToCategory(
          result,
          request.maxResultsPerCategory,
          `Gemini returned no visible patient-guide paper for ${result.category}.`,
        );
        errors.push(
          `Gemini AI가 ${CATEGORY_LABELS[result.category] ?? result.category} 분야에서 표시 가능한 논문을 선택하지 않아 PubMed 후보 논문만 표시합니다.`,
        );
      }
    } catch (error) {
      console.warn("Gemini literature guidance response could not be applied:", error);
    }
  }
}

function mapPubMedArticles(candidates: EvidenceCandidate[]): LiteraturePaper[] {
  return candidates.map((candidate) => {
    const pm = candidate.article;
    return {
    pmid: pm.pmid,
    doi: pm.doi,
    title: pm.title,
    authors: pm.authors,
    journal: pm.journal,
    year: pm.year ?? undefined,
    abstract: pm.abstract,
    tldr: "",
    evidenceLevel: determineEvidenceLevel(pm.pubTypes, pm.title),
    summary: "",
    keyFindings: [],
    relevanceScore: candidate.score,
    applicability: "",
    limitations: candidate.mismatchReasons,
    sourceUrl: `https://pubmed.ncbi.nlm.nih.gov/${pm.pmid}/`,
    source: "PubMed",
  };
  });
}

function determineEvidenceLevel(pubTypes: string[], title: string): EvidenceLevel {
  const typesLower = pubTypes.map((t) => t.toLowerCase());
  const titleLower = title.toLowerCase();

  if (
    typesLower.some((t) => t.includes("meta-analysis") || t.includes("systematic review")) ||
    titleLower.includes("meta-analysis") ||
    titleLower.includes("systematic review")
  ) {
    return "meta_analysis";
  }
  if (
    typesLower.some((t) => t.includes("randomized controlled trial")) ||
    titleLower.includes("randomized") ||
    titleLower.includes("rct")
  ) {
    return "rct";
  }
  if (typesLower.some((t) => t.includes("cohort")) || titleLower.includes("cohort")) {
    return "cohort";
  }
  if (
    typesLower.some((t) => t.includes("case-control")) ||
    titleLower.includes("case-control") ||
    titleLower.includes("case control")
  ) {
    return "case_control";
  }
  if (
    typesLower.some((t) => t.includes("case reports")) ||
    titleLower.includes("case report")
  ) {
    return "case_report";
  }
  if (
    typesLower.some(
      (t) =>
        t.includes("consensus") || t.includes("guideline") || t.includes("editorial")
    )
  ) {
    return "expert_opinion";
  }

  return "unknown";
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
