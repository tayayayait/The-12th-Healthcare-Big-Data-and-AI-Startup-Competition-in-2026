import { resolveGeminiCandidateLimit } from "./literatureCandidatePolicy.ts";

interface GeminiBatchingRequest {
  cancerType: string;
  stage?: string;
  drugName?: string;
  comorbidities?: string[];
  maxResultsPerCategory: number;
}

interface GeminiBatchingPaper {
  pmid?: string;
  title: string;
  abstract: string;
  journal: string;
  year?: number;
  evidenceLevel: string;
}

interface GeminiBatchingCategoryResult {
  category: string;
  papers: GeminiBatchingPaper[];
}

export interface GeminiCategoryAnalysisRequest {
  cancerType: string;
  stage?: string;
  drugName?: string;
  comorbidities?: string[];
  categories: Array<{
    category: string;
    categoryLabel: string;
    papers: GeminiBatchingPaper[];
  }>;
}

interface GeminiBatchingOptions {
  categoryLabels?: Record<string, string>;
  abstractMaxLength?: number;
}

export function buildGeminiCategoryAnalysisRequests(
  request: GeminiBatchingRequest,
  results: GeminiBatchingCategoryResult[],
  options: GeminiBatchingOptions = {},
): GeminiCategoryAnalysisRequest[] {
  const candidateLimit = resolveGeminiCandidateLimit(request.maxResultsPerCategory);
  const abstractMaxLength = options.abstractMaxLength ?? 300;

  return results.flatMap((result) => {
    const papers = result.papers.slice(0, candidateLimit).map((paper) => ({
      pmid: paper.pmid,
      title: paper.title,
      abstract: paper.abstract ? paper.abstract.slice(0, abstractMaxLength) : "No abstract",
      journal: paper.journal,
      year: paper.year,
      evidenceLevel: paper.evidenceLevel,
    }));

    if (papers.length === 0) {
      return [];
    }

    return [
      {
        cancerType: request.cancerType,
        stage: request.stage,
        drugName: request.drugName,
        comorbidities: request.comorbidities,
        categories: [
          {
            category: result.category,
            categoryLabel: options.categoryLabels?.[result.category] ?? result.category,
            papers,
          },
        ],
      },
    ];
  });
}
