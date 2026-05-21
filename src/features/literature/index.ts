/**
 * Literature Feature Module
 *
 * 의학 논문 검색 및 AI 분석 기능의 공개 API 진입점
 */

// 스키마 & 타입
export type {
  LiteratureCategory,
  LiteraturePaper,
  LiteratureCategoryResult,
  LiteratureSearchRequest,
  LiteratureSearchResponse,
  EvidenceLevel,
} from "./literatureSchemas";

export {
  CATEGORY_LABELS,
  EVIDENCE_LEVEL_LABELS,
  EVIDENCE_LEVEL_RANK,
  literatureCategorySchema,
  literaturePaperSchema,
  literatureSearchRequestSchema,
  literatureSearchResponseSchema,
} from "./literatureSchemas";

// 서비스
export { executeLiteratureSearch } from "./literatureService";
