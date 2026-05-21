import { z } from "zod";
import {
  adverseEventSignalSchema,
  evidenceItemSchema,
  trialCandidateSchema,
} from "@/features/evidence/evidenceSchemas";

const uuidSchema = z.string().uuid();
const demoPatientIdSchema = z
  .string()
  .regex(/^PT-\d{4}$/, "데모 환자 ID는 PT-0001 형식이어야 합니다.");

export const patientReferenceSchema = z.union([uuidSchema, demoPatientIdSchema]);

export const analysisRunStatusSchema = z.enum(["running", "partial_success", "success", "failed"]);
export const apiCallStatusSchema = z.enum(["success", "failed", "skipped"]);

export const analysisFeatureFlagsSchema = z
  .object({
    enableNccLiverDiagnosisStats: z.boolean().default(true),
    enableHiraDrugIngredient: z.boolean().default(true),
    enableOpenFdaAdverseEvents: z.boolean().default(true),
    enableRxNormNormalization: z.boolean().default(true),
    enableClinicalTrialMatching: z.boolean().default(true),
    enableHiraDrugUsageStats: z.boolean().default(false),
    enableHiraDiseaseStats: z.boolean().default(false),
    enableHiraHospitalEvaluation: z.boolean().default(false),
    enableNciTrialSearch: z.boolean().default(false),
  })
  .default({});

export const hiraDrugUsageOperationSchema = z.enum([
  "getMeftDivAreaList1.2",
  "getMeftDivClList1.2",
  "getMeftDivSickList1.2",
  "getAtcStp3AreaList1.2",
  "getAtcStp3ClList1.2",
  "getAtcStp3SickList1.2",
  "getAtcStp4AreaList1.2",
  "getAtcStp4ClList1.2",
  "getAtcStp4SickList1.2",
  "getCmpnAreaList1.2",
  "getCmpnClList1.2",
  "getCmpnSickList1.2",
]);

export const hiraDrugUsageOptionsSchema = z.object({
  operation: hiraDrugUsageOperationSchema.default("getMeftDivSickList1.2"),
  numOfRows: z.number().int().min(1).max(1000).optional(),
  pageNo: z.number().int().min(1).optional(),
  diagYm: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
  insupTp: z.string().trim().min(1).max(10).optional(),
  cpmdPrscTp: z.string().trim().min(1).max(10).optional(),
  meftDivNo: z.string().trim().min(1).max(10).optional(),
  atcStep3Cd: z.string().trim().min(1).max(20).optional(),
  atcStep4Cd: z.string().trim().min(1).max(20).optional(),
  gnlNmCd: z.string().trim().min(1).max(20).optional(),
  sidoCd: z.string().trim().min(1).max(20).optional(),
  sgguCd: z.string().trim().min(1).max(20).optional(),
  clCd: z.string().trim().min(1).max(20).optional(),
});

export const hiraDiseaseOperationSchema = z.enum([
  "getDissNameCodeList1",
  "getDissByGenderAgeStats1",
  "getDissByHsptlzFrgnStats1",
  "getDissByClassesStats1",
  "getDissByAreaStats1",
]);

export const hiraDiseaseOptionsSchema = z.object({
  year: z.union([z.string().regex(/^\d{4}$/), z.number().int().min(1900).max(2100)]).optional(),
  sickCd: z.string().trim().min(1).max(10).optional(),
  sickType: z.enum(["1", "2"]).optional(),
  medTp: z.enum(["1", "2"]).optional(),
  searchText: z.string().trim().min(1).max(100).optional(),
  diseaseType: z.enum(["SICK_CD", "SICK_NM"]).optional(),
  numOfRows: z.number().int().min(1).max(1000).optional(),
  pageNo: z.number().int().min(1).optional(),
  operations: z.array(hiraDiseaseOperationSchema).min(1).optional(),
});

export const analyzePatientRequestSchema = z.object({
  patientId: patientReferenceSchema,
  drugName: z.string().trim().min(1).max(120).optional(),
  condition: z.string().trim().min(1).max(160).optional(),
  stage: z.string().trim().min(1).max(60).optional(),
  analysisOptions: analysisFeatureFlagsSchema.optional(),
  drugUsageOptions: hiraDrugUsageOptionsSchema.optional(),
  diseaseOptions: hiraDiseaseOptionsSchema.optional(),
});

export const apiCallLogSchema = z.object({
  apiName: z.string().trim().min(1),
  status: apiCallStatusSchema,
  httpStatus: z.number().int().min(100).max(599).nullable().optional(),
  durationMs: z.number().int().min(0).nullable().optional(),
  resultCode: z.string().trim().min(1).nullable().optional(),
  errorMessage: z.string().trim().min(1).nullable().optional(),
  sourceUrl: z.string().trim().url().optional(),
});

const rxnormAnalysisSummarySchema = z.object({
  rxcuis: z.array(z.string().trim().min(1)).default([]),
  properties: z.record(z.string(), z.unknown()).nullable(),
  relatedConcepts: z.array(z.record(z.string(), z.unknown())).default([]),
});

export const analyzePatientResponseSchema = z.object({
  patientId: patientReferenceSchema,
  analysisRunId: uuidSchema.optional(),
  status: z.enum(["success", "partial_success", "failed"]),
  normalizedDrugName: z.string().trim().min(1).optional(),
  rxnorm: rxnormAnalysisSummarySchema.optional(),
  hiraDiseaseStats: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))).optional(),
  hiraDrugIngredients: z.array(z.record(z.string(), z.unknown())).optional(),
  hiraDrugUsageStats: z.array(z.record(z.string(), z.unknown())).optional(),
  nccLiverDiagnosisStats: z.array(z.record(z.string(), z.unknown())).optional(),
  adverseEventSignal: adverseEventSignalSchema.nullable().optional(),
  trialCandidates: z.array(trialCandidateSchema).optional(),
  evidenceItems: z.array(evidenceItemSchema).optional(),
  apiStatuses: z.array(apiCallLogSchema),
  persisted: z.boolean().optional(),
});

export type PatientReference = z.output<typeof patientReferenceSchema>;
export type AnalysisRunStatus = z.output<typeof analysisRunStatusSchema>;
export type AnalysisFeatureFlags = z.output<typeof analysisFeatureFlagsSchema>;
export type HiraDrugUsageOperation = z.output<typeof hiraDrugUsageOperationSchema>;
export type HiraDrugUsageOptions = z.output<typeof hiraDrugUsageOptionsSchema>;
export type HiraDiseaseOperation = z.output<typeof hiraDiseaseOperationSchema>;
export type HiraDiseaseOptions = z.output<typeof hiraDiseaseOptionsSchema>;
export type AnalyzePatientRequest = z.input<typeof analyzePatientRequestSchema>;
export type ParsedAnalyzePatientRequest = z.output<typeof analyzePatientRequestSchema>;
export type ApiCallLog = z.output<typeof apiCallLogSchema>;
export type AnalyzePatientResponse = z.output<typeof analyzePatientResponseSchema>;

export const parseAnalyzePatientRequest = (data: unknown): ParsedAnalyzePatientRequest =>
  analyzePatientRequestSchema.parse(data);

export const parseAnalyzePatientResponse = (data: unknown): AnalyzePatientResponse =>
  analyzePatientResponseSchema.parse(data);
