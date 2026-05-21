export type ApiAuthStatus = "ok" | "missing" | "error";
export type ApiRuntimeStatus = "정상" | "지연" | "실패" | "미설정";
export type ApiCallStatus = "success" | "failed" | "skipped";

export interface ApiIntegration {
  apiName: string;
  envName: string | null;
  required: boolean;
  configured: boolean;
  ready: boolean;
  usedFor: string[];
}

export interface ApiLogSummaryInput {
  apiName: string;
  status: ApiCallStatus;
  durationMs: number | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface ApiStatusRow {
  name: string;
  authStatus: ApiAuthStatus;
  lastCalled: string;
  avgMs: number | null;
  failRate: number;
  lastError: string | null;
  status: ApiRuntimeStatus;
  usedFor: string[];
}

interface BuildApiStatusRowsInput {
  integrations: ApiIntegration[];
  logs: ApiLogSummaryInput[];
  checkedAt: string;
}

const SLOW_THRESHOLD_MS = 3000;

const newestFirst = (left: ApiLogSummaryInput, right: ApiLogSummaryInput) =>
  new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(value));

const average = (values: number[]) => {
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
};

const calculateFailRate = (logs: ApiLogSummaryInput[]) => {
  if (logs.length === 0) return 0;
  const failed = logs.filter((log) => log.status === "failed").length;
  return Math.round((failed / logs.length) * 1000) / 10;
};

const classifyStatus = (
  integration: ApiIntegration,
  logs: ApiLogSummaryInput[],
  avgMs: number | null,
): ApiRuntimeStatus => {
  if (!integration.ready || (integration.required && !integration.configured)) {
    return "미설정";
  }

  const latest = logs[0];
  if (latest?.status === "failed" || calculateFailRate(logs) >= 5) {
    return "실패";
  }

  if (avgMs !== null && avgMs >= SLOW_THRESHOLD_MS) {
    return "지연";
  }

  return "정상";
};

const authStatusOf = (integration: ApiIntegration): ApiAuthStatus => {
  if (!integration.ready || (integration.required && !integration.configured)) {
    return "missing";
  }
  return "ok";
};

export const buildApiStatusRows = ({
  integrations,
  logs,
  checkedAt,
}: BuildApiStatusRowsInput): ApiStatusRow[] => {
  const logsByApi = logs.reduce<Record<string, ApiLogSummaryInput[]>>((groups, log) => {
    groups[log.apiName] = [...(groups[log.apiName] ?? []), log];
    return groups;
  }, {});

  return integrations.map((integration) => {
    const apiLogs = [...(logsByApi[integration.apiName] ?? [])].sort(newestFirst);
    const avgMs = average(
      apiLogs.flatMap((log) => (log.durationMs === null ? [] : [log.durationMs])),
    );
    const latest = apiLogs[0];
    const status = classifyStatus(integration, apiLogs, avgMs);

    return {
      name: integration.apiName,
      authStatus: authStatusOf(integration),
      lastCalled: latest ? formatDateTime(latest.createdAt) : "없음",
      avgMs,
      failRate: calculateFailRate(apiLogs),
      lastError:
        latest?.status === "failed"
          ? latest.errorMessage || "오류 메시지 없음"
          : status === "미설정"
            ? `${integration.envName ?? integration.apiName} 미설정`
            : null,
      status,
      usedFor: integration.usedFor,
    };
  });
};

export const buildApiStatusCheckedAt = () => new Date().toISOString();
