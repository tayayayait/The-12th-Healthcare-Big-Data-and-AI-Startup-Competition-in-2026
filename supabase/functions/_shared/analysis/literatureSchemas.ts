import { z } from "https://esm.sh/zod@3.22.4";

// ─── 논문 검색 카테고리 ───────────────────────────────────
export const literatureCategorySchema = z.enum([
  "diet",
  "lifestyle",
  "drug_therapy",
  "surgery",
]);

export type LiteratureCategory = z.infer<typeof literatureCategorySchema>;

export const CATEGORY_LABELS: Record<LiteratureCategory, string> = {
  diet: "식단·영양",
  lifestyle: "생활습관",
  drug_therapy: "약물 치료",
  surgery: "수술적 치료",
};

// ─── 근거 수준 (Oxford EBM) ──────────────────────────────
export const evidenceLevelSchema = z.enum([
  "meta_analysis",
  "rct",
  "cohort",
  "case_control",
  "case_report",
  "expert_opinion",
  "unknown",
]);

export type EvidenceLevel = z.infer<typeof evidenceLevelSchema>;

export const applicabilityLevelSchema = z.enum([
  "direct",
  "indirect",
  "background",
  "excluded",
]);

export type ApplicabilityLevel = z.infer<typeof applicabilityLevelSchema>;

export const EVIDENCE_LEVEL_LABELS: Record<EvidenceLevel, string> = {
  meta_analysis: "메타분석/체계적문헌고찰",
  rct: "무작위대조시험 (RCT)",
  cohort: "코호트 연구",
  case_control: "환자-대조군 연구",
  case_report: "증례보고",
  expert_opinion: "전문가 의견",
  unknown: "미분류",
};

export const EVIDENCE_LEVEL_RANK: Record<EvidenceLevel, number> = {
  meta_analysis: 1,
  rct: 2,
  cohort: 3,
  case_control: 4,
  case_report: 5,
  expert_opinion: 6,
  unknown: 7,
};

// ─── 개별 논문 스키마 ─────────────────────────────────────
export const literaturePaperSchema = z.object({
  pmid: z.string().trim().optional(),
  doi: z.string().trim().optional(),
  semanticScholarId: z.string().trim().optional(),
  title: z.string().trim().min(1),
  translatedTitle: z.string().trim().optional(),
  authors: z.string().trim().default(""),
  journal: z.string().trim().default(""),
  year: z.number().int().min(1900).max(2100).optional(),
  abstract: z.string().trim().default(""),
  tldr: z.string().trim().optional(),
  evidenceLevel: evidenceLevelSchema.default("unknown"),
  summary: z.string().trim().default(""),
  keyFindings: z.array(z.string().trim().min(1)).default([]),
  relevanceScore: z.number().min(0).max(1).default(0),
  applicability: z.string().trim().default(""),
  applicabilityLevel: applicabilityLevelSchema.optional(),
  applicabilityReason: z.string().trim().optional(),
  exclusionReason: z.string().trim().optional(),
  selectedForPatientGuide: z.boolean().optional(),
  usedForRecommendations: z.boolean().optional(),
  limitations: z.array(z.string().trim().min(1)).default([]),
  sourceUrl: z.string().trim().url().optional(),
  citationCount: z.number().int().min(0).optional(),
  openAccessPdfUrl: z.string().trim().url().optional(),
  source: z.enum(["PubMed", "SemanticScholar", "both"]).default("PubMed"),
});

export type LiteraturePaper = z.infer<typeof literaturePaperSchema>;

// ─── 카테고리별 분석 결과 ──────────────────────────────────
export const literatureCategoryResultSchema = z.object({
  category: literatureCategorySchema,
  papers: z.array(literaturePaperSchema).default([]),
  overallSummary: z.string().trim().default(""),
  managementDirection: z.string().trim().default(""),
  recommendations: z.array(z.string().trim().min(1)).default([]),
  searchQuery: z.string().trim().default(""),
  totalFound: z.number().int().min(0).default(0),
});

export type LiteratureCategoryResult = z.infer<typeof literatureCategoryResultSchema>;

// ─── 검색 요청 스키마 ─────────────────────────────────────
export const literatureSearchRequestSchema = z.object({
  patientId: z.string().trim().min(1),
  cancerType: z.string().trim().min(1),
  stage: z.string().trim().optional(),
  patientAge: z.number().int().min(0).max(120).nullable().optional(),
  drugName: z.string().trim().optional(),
  comorbidities: z.array(z.string().trim()).default([]),
  recentYears: z.number().int().min(1).max(50).optional(),
  categories: z.array(literatureCategorySchema).default(["diet", "lifestyle", "drug_therapy", "surgery"]),
  maxResultsPerCategory: z.number().int().min(1).max(50).default(10),
});

export type LiteratureSearchRequest = z.input<typeof literatureSearchRequestSchema>;
export type ParsedLiteratureSearchRequest = z.infer<typeof literatureSearchRequestSchema>;

// ─── 검색 응답 스키마 ─────────────────────────────────────
export const literatureSearchResponseSchema = z.object({
  patientId: z.string().trim().min(1),
  status: z.enum(["success", "partial_success", "failed"]),
  results: z.array(literatureCategoryResultSchema).default([]),
  disclaimer: z.string().trim().default(
    "본 정보는 참고용이며, 의료 전문가의 판단을 대체하지 않습니다. 모든 치료 결정은 담당 의료진과 상의하세요."
  ),
  searchedAt: z.string().datetime(),
  errors: z.array(z.string().trim().min(1)).default([]),
});

export type LiteratureSearchResponse = z.infer<typeof literatureSearchResponseSchema>;

// ─── 파서 ─────────────────────────────────────────────────
export const parseLiteratureSearchRequest = (data: unknown): ParsedLiteratureSearchRequest =>
  literatureSearchRequestSchema.parse(data);

export const parseLiteratureSearchResponse = (data: unknown): LiteratureSearchResponse =>
  literatureSearchResponseSchema.parse(data);
