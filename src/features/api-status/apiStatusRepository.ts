import {
  buildApiStatusCheckedAt,
  buildApiStatusRows,
  type ApiIntegration,
  type ApiLogSummaryInput,
  type ApiStatusRow,
} from "./apiStatusModel";
import { buildApiStatusResultFromSources } from "./apiStatusLoaderModel";
import { supabase } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getIntegrationStatus } from "@/lib/supabase/functions";

interface ApiCallLogRow {
  api_name: string;
  status: "success" | "failed" | "skipped";
  duration_ms: number | null;
  error_message: string | null;
  created_at: string;
}

export interface ApiStatusResult {
  rows: ApiStatusRow[];
  checkedAt: string;
  error?: string;
}

const DEFAULT_INTEGRATIONS: ApiIntegration[] = [
  {
    apiName: "NCC_LIVER_DIAGNOSIS",
    envName: "PUBLIC_DATA_SERVICE_KEY",
    required: true,
    configured: false,
    ready: false,
    usedFor: ["간암 진단 통계"],
  },
  {
    apiName: "HIRA_DRUG_INGREDIENT",
    envName: "PUBLIC_DATA_SERVICE_KEY",
    required: true,
    configured: false,
    ready: false,
    usedFor: ["의약품 성분/제형 정보"],
  },
  {
    apiName: "RxNorm",
    envName: null,
    required: false,
    configured: true,
    ready: true,
    usedFor: ["약물명 정규화"],
  },
  {
    apiName: "openFDA",
    envName: "OPENFDA_API_KEY",
    required: false,
    configured: false,
    ready: true,
    usedFor: ["이상사례 자발 보고 신호"],
  },
  {
    apiName: "PubMed / NCBI",
    envName: "NCBI_API_KEY",
    required: false,
    configured: false,
    ready: true,
    usedFor: ["의학 논문 검색"],
  },
  {
    apiName: "ClinicalTrials",
    envName: null,
    required: false,
    configured: true,
    ready: true,
    usedFor: ["임상시험 후보 조회"],
  },
  {
    apiName: "Gemini API",
    envName: "GEMINI_API_KEY",
    required: true,
    configured: false,
    ready: false,
    usedFor: ["환자 정보 구조화", "근거 리포트 생성"],
  },
];

const applyIntegrationEnvelope = async () => {
  const envelope = await getIntegrationStatus();
  if (!envelope.ok || !envelope.data) {
    throw new Error(envelope.errors?.[0]?.message ?? "integrations-status 응답 오류");
  }

  const byEnv = new Map(envelope.data.integrations.map((item) => [item.envName, item]));

  return DEFAULT_INTEGRATIONS.map((integration) => {
    if (!integration.envName) return integration;
    const remote = byEnv.get(integration.envName);
    if (!remote) return integration;
    return {
      ...integration,
      configured: remote.configured,
      ready: remote.ready,
    };
  });
};

const loadRecentApiLogs = async (): Promise<ApiLogSummaryInput[]> => {
  const { data, error } = await supabase
    .from("api_call_logs")
    .select("api_name,status,duration_ms,error_message,created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    throw error;
  }

  return ((data ?? []) as ApiCallLogRow[]).map((row) => ({
    apiName: row.api_name,
    status: row.status,
    durationMs: row.duration_ms,
    errorMessage: row.error_message,
    createdAt: row.created_at,
  }));
};

export const loadApiStatus = async (): Promise<ApiStatusResult> => {
  const checkedAt = buildApiStatusCheckedAt();

  if (!isSupabaseConfigured()) {
    return {
      checkedAt,
      rows: buildApiStatusRows({
        integrations: DEFAULT_INTEGRATIONS,
        logs: [],
        checkedAt,
      }),
      error: "Supabase URL 또는 anon key가 설정되지 않았습니다.",
    };
  }

  const [integrationsResult, logsResult] = await Promise.all([
    applyIntegrationEnvelope()
      .then((integrations) => ({ ok: true as const, integrations }))
      .catch((error) => ({
        ok: false as const,
        error: error instanceof Error ? error.message : "integrations-status 조회 실패",
      })),
    loadRecentApiLogs()
      .then((value) => ({ ok: true as const, value }))
      .catch((error) => ({
        ok: false as const,
        error: error instanceof Error ? error.message : "api_call_logs 조회 실패",
      })),
  ]);

  return buildApiStatusResultFromSources({
    checkedAt,
    fallbackIntegrations: DEFAULT_INTEGRATIONS,
    integrationsResult,
    logsResult,
  });
};
