import {
  analyzePatientRequestSchema,
  type AnalyzePatientRequest,
  type AnalyzePatientResponse,
} from "@/features/analysis/analysisSchemas";
import {
  structurePatientPayloadSchema,
  type StructuredPatientResult,
  type StructurePatientPayload,
} from "@/features/patients/patientSchemas";
import {
  reportGenerationRequestSchema,
  type GeneratedReport,
  type ReportGenerationRequest,
} from "@/features/reports/reportSchemas";
import { isSupabaseConfigured } from "./config";
import { supabase } from "./client";

export interface ApiEnvelope<T> {
  ok: boolean;
  data: T | null;
  meta?: Record<string, unknown>;
  errors?: Array<{
    code: string;
    message: string;
    source?: string;
  }>;
}

export interface IntegrationStatus {
  projectId: string;
  checkedAt: string;
  integrations: Array<{
    apiName: string;
    envName: string;
    required: boolean;
    ready: boolean;
    configured: boolean;
    status: "configured" | "missing_secret" | "optional_missing";
    usedFor: string[];
  }>;
}

export async function invokeFunction<T>(
  functionName: string,
  body?: Record<string, unknown>,
): Promise<ApiEnvelope<T>> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase URL 또는 anon key가 설정되지 않았습니다.");
  }

  const { data, error } = await supabase.functions.invoke<ApiEnvelope<T>>(functionName, {
    body,
  });

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error("Edge Function 응답이 비어 있습니다.");
  }

  return data;
}

export function getIntegrationStatus() {
  return invokeFunction<IntegrationStatus>("integrations-status");
}

export function structurePatient(payload: StructurePatientPayload) {
  return invokeFunction<StructuredPatientResult>(
    "structure-patient",
    structurePatientPayloadSchema.parse(payload),
  );
}

export function analyzePatient(payload: AnalyzePatientRequest) {
  return invokeFunction<AnalyzePatientResponse>(
    "analyze-patient",
    analyzePatientRequestSchema.parse(payload),
  );
}

export function generateReport(payload: ReportGenerationRequest) {
  return invokeFunction<GeneratedReport>(
    "generate-report",
    reportGenerationRequestSchema.parse(payload),
  );
}
