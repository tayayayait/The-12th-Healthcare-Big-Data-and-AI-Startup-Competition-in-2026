const MIN_PUBMED_CANDIDATES = 40;
const MAX_PUBMED_CANDIDATES = 80;
const MIN_GEMINI_CANDIDATES = 8;
const MAX_GEMINI_CANDIDATES = 10;

export function resolvePubMedCandidatePoolSize(maxResultsPerCategory: number): number {
  return clamp(maxResultsPerCategory * 8, MIN_PUBMED_CANDIDATES, MAX_PUBMED_CANDIDATES);
}

export function resolveGeminiCandidateLimit(maxResultsPerCategory: number): number {
  return clamp(maxResultsPerCategory + 3, MIN_GEMINI_CANDIDATES, MAX_GEMINI_CANDIDATES);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
