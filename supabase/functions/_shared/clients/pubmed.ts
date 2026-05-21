import {
  getEvidenceProfile,
  getTreatmentAliases,
  uniqueTerms,
  type EvidenceCategory,
} from "../evidence/evidenceProfiles.ts";

/**
 * PubMed E-utilities API 클라이언트 (Deno / Supabase Edge Functions)
 */

const EUTILS_BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
const DEFAULT_PUBMED_TIMEOUT_MS = 12000;

interface PubMedRequestOptions {
  apiKey?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface PubMedSearchOptions extends PubMedRequestOptions {
  query: string;
  maxResults?: number;
  minDate?: string; // YYYY/MM/DD
  maxDate?: string;
  sortBy?: "relevance" | "pub_date";
}

export interface PubMedArticle {
  pmid: string;
  title: string;
  abstract: string;
  authors: string;
  journal: string;
  year: number | null;
  doi: string;
  pubTypes: string[];
  meshTerms: string[];
}

interface ESearchResult {
  esearchresult: {
    count: string;
    idlist: string[];
    querytranslation?: string;
  };
}

/**
 * PubMed에서 키워드 검색 후 PMID 목록을 반환합니다.
 */
export async function searchPubMed(options: PubMedSearchOptions): Promise<{
  pmids: string[];
  totalCount: number;
}> {
  const {
    query,
    maxResults = 10,
    minDate,
    maxDate,
    sortBy = "relevance",
    apiKey,
    timeoutMs,
    fetchImpl,
  } = options;

  const params = new URLSearchParams({
    db: "pubmed",
    term: query,
    retmax: String(maxResults),
    retmode: "json",
    sort: sortBy,
  });

  if (apiKey) params.set("api_key", apiKey);
  if (minDate) params.set("mindate", minDate);
  if (maxDate) params.set("maxdate", maxDate);
  if (minDate || maxDate) params.set("datetype", "pdat");

  const url = `${EUTILS_BASE}/esearch.fcgi?${params.toString()}`;

  const { response, body: data } = await requestPubMed<ESearchResult>(
    url,
    (res) => res.json() as Promise<ESearchResult>,
    { timeoutMs, fetchImpl },
  );
  if (!response.ok) {
    throw new Error(`PubMed ESearch failed: ${response.status} ${response.statusText}`);
  }
  if (!data?.esearchresult) {
    throw new Error("PubMed ESearch returned an invalid response.");
  }

  return {
    pmids: data.esearchresult.idlist ?? [],
    totalCount: parseInt(data.esearchresult.count, 10) || 0,
  };
}

/**
 * PMID 목록으로 논문 상세 정보를 조회합니다.
 */
export async function fetchPubMedArticles(
  pmids: string[],
  apiKeyOrOptions?: string | PubMedRequestOptions,
): Promise<PubMedArticle[]> {
  if (pmids.length === 0) return [];
  const options =
    typeof apiKeyOrOptions === "string"
      ? { apiKey: apiKeyOrOptions }
      : (apiKeyOrOptions ?? {});

  const params = new URLSearchParams({
    db: "pubmed",
    id: pmids.join(","),
    retmode: "xml",
    rettype: "abstract",
  });

  if (options.apiKey) params.set("api_key", options.apiKey);

  const url = `${EUTILS_BASE}/efetch.fcgi?${params.toString()}`;
  const { response, body: xml } = await requestPubMed<string>(
    url,
    (res) => res.text(),
    { timeoutMs: options.timeoutMs, fetchImpl: options.fetchImpl },
  );

  if (!response.ok) {
    throw new Error(`PubMed EFetch failed: ${response.status} ${response.statusText}`);
  }
  if (xml === null) {
    throw new Error("PubMed EFetch returned an invalid response.");
  }

  return parsePubMedXml(xml);
}

async function requestPubMed<T>(
  url: string,
  readBody: (response: Response) => Promise<T>,
  options: Omit<PubMedRequestOptions, "apiKey"> = {},
): Promise<{ response: Response; body: T | null }> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_PUBMED_TIMEOUT_MS;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await (options.fetchImpl ?? fetch)(url, {
      signal: controller.signal,
    });
    if (!response.ok) {
      return { response, body: null };
    }
    const body = await readBody(response);
    return { response, body };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`PubMed request timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * PubMed XML 파서 (서버사이드 정규식 파싱)
 */
function parsePubMedXml(xml: string): PubMedArticle[] {
  const articles: PubMedArticle[] = [];
  const articleBlocks = xml.split("<PubmedArticle>").slice(1);

  for (const block of articleBlocks) {
    const pmid = extractTag(block, "PMID") ?? "";
    const title = extractTag(block, "ArticleTitle") ?? "제목 없음";
    const abstractTexts = extractAllTags(block, "AbstractText");
    const abstract = abstractTexts.join(" ");
    const authors = extractAuthors(block);
    const journal = extractTag(block, "Title") ?? extractTag(block, "ISOAbbreviation") ?? "";
    const yearStr = extractTag(block, "Year") ?? extractNestedTag(block, "PubMedPubDate", "Year");
    const year = yearStr ? parseInt(yearStr, 10) : null;
    const doiMatch = block.match(/<ArticleId IdType="doi">([^<]+)<\/ArticleId>/);
    const doi = doiMatch?.[1] ?? "";
    const pubTypes = extractAllTags(block, "PublicationType");
    const meshTerms = extractAllTags(block, "DescriptorName");

    articles.push({
      pmid,
      title: cleanHtml(title),
      abstract: cleanHtml(abstract),
      authors,
      journal,
      year: year && year > 1900 ? year : null,
      doi,
      pubTypes,
      meshTerms,
    });
  }

  return articles;
}

function extractTag(text: string, tagName: string): string | null {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const match = text.match(regex);
  return match ? match[1].trim() : null;
}

function extractAllTags(text: string, tagName: string): string[] {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, "gi");
  const results: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    results.push(match[1].trim());
  }
  return results;
}

function extractNestedTag(text: string, parentTag: string, childTag: string): string | null {
  const parentRegex = new RegExp(
    `<${parentTag}[^>]*>[\\s\\S]*?<${childTag}>([^<]+)<\\/${childTag}>[\\s\\S]*?<\\/${parentTag}>`,
    "i"
  );
  const match = text.match(parentRegex);
  return match ? match[1].trim() : null;
}

function extractAuthors(block: string): string {
  const authorRegex = /<Author[^>]*>[\s\S]*?<LastName>([^<]+)<\/LastName>[\s\S]*?<Initials>([^<]*)<\/Initials>[\s\S]*?<\/Author>/gi;
  const names: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = authorRegex.exec(block)) !== null) {
    names.push(`${match[1]} ${match[2]}`);
  }

  if (names.length === 0) return "";
  if (names.length <= 3) return names.join(", ");
  return `${names.slice(0, 3).join(", ")} 외 ${names.length - 3}명`;
}

function cleanHtml(text: string): string {
  return text.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

export interface PubMedQueryParams {
  cancerType: string;
  drugName?: string;
  category: EvidenceCategory;
}

export function buildPubMedQuery(params: PubMedQueryParams): string {
  const { cancerType, drugName, category } = params;
  const profile = getEvidenceProfile(cancerType);

  const conditionTerms = uniqueTerms([
    ...profile.conditionAliases,
    ...profile.broaderConditionTerms,
  ]);
  const cancerTerm = joinOrTerms(conditionTerms);
  const categoryTerm = joinOrTerms(profile.categoryTerms[category] ?? []);
  const stageTerm = joinOrTerms(profile.stageTerms);

  const categoryQuery =
    category === "drug_therapy" && drugName
      ? `(${joinOrTerms(getTreatmentAliases(profile, drugName))} AND (${categoryTerm} OR ${stageTerm}))`
      : categoryTerm;

  const qualityFilter =
    '(systematic review[pt] OR meta-analysis[pt] OR clinical trial[pt] OR randomized controlled trial[pt] OR guideline[pt] OR review[pt])';

  return `${cancerTerm} AND ${categoryQuery} AND ${qualityFilter}`;
}

function joinOrTerms(terms: string[]): string {
  const fieldedTerms = uniqueTerms(terms).flatMap((term) => [
    `${formatPubMedTerm(term)}[Title/Abstract]`,
    `${formatPubMedTerm(term)}[MeSH Terms]`,
  ]);

  return `(${fieldedTerms.join(" OR ")})`;
}

function formatPubMedTerm(term: string): string {
  return /^[a-z0-9]+$/i.test(term) ? term : `"${term}"`;
}
