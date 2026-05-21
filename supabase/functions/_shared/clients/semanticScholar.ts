/**
 * Semantic Scholar API 클라이언트 (Deno / Supabase Edge Functions)
 */

const S2_BASE = "https://api.semanticscholar.org/graph/v1";

export interface S2SearchOptions {
  query: string;
  maxResults?: number;
  year?: string;
  fieldsOfStudy?: string[];
  openAccessOnly?: boolean;
  apiKey?: string;
}

export interface S2Paper {
  paperId: string;
  title: string;
  abstract: string | null;
  year: number | null;
  citationCount: number;
  tldr: string | null;
  authors: string;
  journal: string;
  doi: string;
  url: string;
  openAccessPdfUrl: string | null;
  fieldsOfStudy: string[];
}

interface S2SearchResponse {
  total: number;
  data: Array<{
    paperId: string;
    title?: string;
    abstract?: string | null;
    year?: number | null;
    citationCount?: number;
    tldr?: { text: string } | null;
    authors?: Array<{ name: string }>;
    journal?: { name?: string } | null;
    externalIds?: { DOI?: string } | null;
    url?: string;
    openAccessPdf?: { url: string } | null;
    fieldsOfStudy?: string[] | null;
  }>;
}

export async function searchSemanticScholar(options: S2SearchOptions): Promise<{
  papers: S2Paper[];
  totalCount: number;
}> {
  const { query, maxResults = 10, year, fieldsOfStudy, openAccessOnly, apiKey } = options;

  const fields = [
    "paperId",
    "title",
    "abstract",
    "year",
    "citationCount",
    "tldr",
    "authors",
    "journal",
    "externalIds",
    "url",
    "openAccessPdf",
    "fieldsOfStudy",
  ].join(",");

  const params = new URLSearchParams({
    query,
    limit: String(Math.min(maxResults, 100)),
    fields,
  });

  if (year) params.set("year", year);
  if (fieldsOfStudy?.length) params.set("fieldsOfStudy", fieldsOfStudy.join(","));
  if (openAccessOnly) params.set("openAccessPdf", "");

  const url = `${S2_BASE}/paper/search?${params.toString()}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (apiKey) headers["x-api-key"] = apiKey;

  const response = await fetch(url, { headers });

  if (!response.ok) {
    throw new Error(`Semantic Scholar search failed: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as S2SearchResponse;

  const papers: S2Paper[] = (data.data ?? []).map((item) => ({
    paperId: item.paperId,
    title: item.title ?? "제목 없음",
    abstract: item.abstract ?? null,
    year: item.year ?? null,
    citationCount: item.citationCount ?? 0,
    tldr: item.tldr?.text ?? null,
    authors: formatAuthors(item.authors ?? []),
    journal: item.journal?.name ?? "",
    doi: item.externalIds?.DOI ?? "",
    url: item.url ?? `https://www.semanticscholar.org/paper/${item.paperId}`,
    openAccessPdfUrl: item.openAccessPdf?.url ?? null,
    fieldsOfStudy: item.fieldsOfStudy ?? [],
  }));

  return {
    papers,
    totalCount: data.total ?? papers.length,
  };
}

export async function getS2PaperByPmid(pmid: string, apiKey?: string): Promise<S2Paper | null> {
  const fields =
    "paperId,title,abstract,year,citationCount,tldr,authors,journal,externalIds,url,openAccessPdf,fieldsOfStudy";

  const url = `${S2_BASE}/paper/PMID:${pmid}?fields=${fields}`;

  const headers: Record<string, string> = { Accept: "application/json" };
  if (apiKey) headers["x-api-key"] = apiKey;

  try {
    const response = await fetch(url, { headers });
    if (!response.ok) return null;

    const item = await response.json();
    return {
      paperId: item.paperId,
      title: item.title ?? "",
      abstract: item.abstract ?? null,
      year: item.year ?? null,
      citationCount: item.citationCount ?? 0,
      tldr: item.tldr?.text ?? null,
      authors: formatAuthors(item.authors ?? []),
      journal: item.journal?.name ?? "",
      doi: item.externalIds?.DOI ?? "",
      url: item.url ?? "",
      openAccessPdfUrl: item.openAccessPdf?.url ?? null,
      fieldsOfStudy: item.fieldsOfStudy ?? [],
    };
  } catch {
    return null;
  }
}

function formatAuthors(authors: Array<{ name: string }>): string {
  if (authors.length === 0) return "";
  if (authors.length <= 3) return authors.map((a) => a.name).join(", ");
  return `${authors.slice(0, 3).map((a) => a.name).join(", ")} 외 ${authors.length - 3}명`;
}

export function buildS2Query(params: {
  cancerType: string;
  drugName?: string;
  category: "diet" | "lifestyle" | "drug_therapy" | "surgery";
}): string {
  const { cancerType, drugName, category } = params;

  const categoryQueries: Record<string, string> = {
    diet: `${cancerType} cancer diet nutrition dietary intervention`,
    lifestyle: `${cancerType} cancer exercise physical activity lifestyle quality of life`,
    drug_therapy: drugName
      ? `${cancerType} cancer ${drugName} treatment efficacy outcomes`
      : `${cancerType} cancer drug therapy treatment outcomes`,
    surgery: `${cancerType} cancer surgery surgical resection outcomes`,
  };

  return categoryQueries[category] ?? categoryQueries.diet;
}
