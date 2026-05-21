import { z } from "zod";

import { evidenceSourceSchema } from "@/features/evidence/evidenceSchemas";

export const reportTypeSchema = z.enum(["clinician_summary"]);
export const reportToneSchema = z.enum(["clinician", "patient_draft"]);
export const reportLengthSchema = z.enum(["short", "standard", "detailed"]);

export const forbiddenReportPhrases = [
  "정확한 생존율 예측",
  "부작용 발생을 확정적으로 예측",
  "AI가 치료법을 결정",
  "의료기기 인증 완료",
  "의사 없이 치료 판단 가능",
] as const;

export const reportGenerationRequestSchema = z.object({
  analysisRunId: z.string().uuid(),
  reportType: reportTypeSchema.default("clinician_summary"),
  tone: reportToneSchema.default("clinician"),
  length: reportLengthSchema.default("standard"),
  showSources: z.boolean().default(true),
});

const reportTextSchema = z.string().trim().min(1);

export const reportEvidenceRowSchema = z.object({
  source: evidenceSourceSchema,
  claim: reportTextSchema,
  limitation: reportTextSchema,
});

export const generatedReportSchema = z
  .object({
    summary: z.array(reportTextSchema),
    evidenceTable: z.array(reportEvidenceRowSchema),
    limitations: z.array(reportTextSchema),
    recommendedNextChecks: z.array(reportTextSchema),
    sourceIds: z.array(evidenceSourceSchema).default([]),
  })
  .superRefine((report, context) => {
    const serialized = JSON.stringify(report);
    for (const phrase of forbiddenReportPhrases) {
      if (serialized.includes(phrase)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: `금지 표현이 포함되어 있습니다: ${phrase}`,
        });
      }
    }
  });

export type ReportType = z.output<typeof reportTypeSchema>;
export type ReportTone = z.output<typeof reportToneSchema>;
export type ReportLength = z.output<typeof reportLengthSchema>;
export type ReportGenerationRequest = z.output<typeof reportGenerationRequestSchema>;
export type GeneratedReport = z.output<typeof generatedReportSchema>;

export const parseReportGenerationRequest = (data: unknown): ReportGenerationRequest =>
  reportGenerationRequestSchema.parse(data);

export const parseGeneratedReport = (data: unknown): GeneratedReport =>
  generatedReportSchema.parse(data);
