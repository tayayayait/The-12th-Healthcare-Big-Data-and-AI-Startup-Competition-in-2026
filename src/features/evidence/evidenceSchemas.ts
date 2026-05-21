import { z } from "zod";

export const evidenceSourceSchema = z.enum([
  "NCC",
  "HIRA",
  "HIRA_DISEASE",
  "HIRA_DRUG_INGREDIENT",
  "HIRA_DRUG_USAGE",
  "RxNorm",
  "openFDA",
  "ClinicalTrials",
  "NCI",
  "Gemini",
  "PubMed",
  "SemanticScholar",
]);

export const evidenceJsonSchema = z.record(z.string(), z.unknown());

export const evidenceItemSchema = z.object({
  source: evidenceSourceSchema,
  sourceUrl: z.string().trim().url(),
  queryJson: evidenceJsonSchema.default({}),
  responseSummaryJson: evidenceJsonSchema.default({}),
  limitations: z.array(z.string().trim().min(1)).default([]),
  retrievedAt: z.string().datetime(),
});

export const adverseEventSignalSchema = z.object({
  drugName: z.string().trim().min(1),
  totalReports: z.number().int().min(0).nullable(),
  seriousReportCount: z.number().int().min(0).nullable(),
  topReactions: z
    .array(
      z.object({
        reaction: z.string().trim().min(1),
        count: z.number().int().min(0),
      }),
    )
    .default([]),
});

export const trialRecruitmentStatusSchema = z.enum([
  "Recruiting",
  "Not yet recruiting",
  "Active",
  "Active, not recruiting",
  "Completed",
  "Unknown",
]);

export const trialCandidateSchema = z.object({
  nctId: z.string().regex(/^NCT\d{8}$/),
  title: z.string().trim().min(1),
  officialTitle: z.string().trim().min(1).optional(),
  status: trialRecruitmentStatusSchema,
  phases: z.array(z.string().trim().min(1)).default([]),
  conditions: z.array(z.string().trim().min(1)).default([]),
  interventions: z.array(z.string().trim().min(1)).default([]),
  briefSummary: z.string().trim().min(1).optional(),
  detailedDescription: z.string().trim().min(1).optional(),
  eligibilityCriteria: z.string().trim().min(1).optional(),
  studyType: z.string().trim().min(1).optional(),
  allocation: z.string().trim().min(1).optional(),
  interventionModel: z.string().trim().min(1).optional(),
  primaryPurpose: z.string().trim().min(1).optional(),
  masking: z.string().trim().min(1).optional(),
  enrollmentCount: z.number().int().min(0).optional(),
  enrollmentType: z.string().trim().min(1).optional(),
  sex: z.string().trim().min(1).optional(),
  minimumAge: z.string().trim().min(1).optional(),
  maximumAge: z.string().trim().min(1).optional(),
  healthyVolunteers: z.boolean().optional(),
  startDate: z.string().trim().min(1).optional(),
  primaryCompletionDate: z.string().trim().min(1).optional(),
  resultsAvailable: z.boolean().optional(),
  outcomeMeasures: z.array(z.record(z.string(), z.unknown())).optional(),
  adverseEventGroups: z.array(z.record(z.string(), z.unknown())).optional(),
  summaryKo: z.string().optional(),
  recommendationRationale: z.string().optional(),
  resultSummaryKo: z.string().optional(),
  resultDetailKo: z.string().optional(),
  locations: z
    .array(
      z.object({
        country: z.string().trim().min(1),
        facility: z.string().trim().min(1).optional(),
        city: z.string().trim().min(1).optional(),
      }),
    )
    .default([]),
  matchScore: z.number().int().min(0).max(100).default(0),
});

export type EvidenceSource = z.output<typeof evidenceSourceSchema>;
export type EvidenceItem = z.output<typeof evidenceItemSchema>;
export type AdverseEventSignal = z.output<typeof adverseEventSignalSchema>;
export type TrialCandidate = z.output<typeof trialCandidateSchema>;

export const parseEvidenceItem = (data: unknown): EvidenceItem => evidenceItemSchema.parse(data);

export const parseTrialCandidate = (data: unknown): TrialCandidate =>
  trialCandidateSchema.parse(data);
