import {
  buildApiStatusRows,
  type ApiIntegration,
  type ApiLogSummaryInput,
} from "./api-status/apiStatusModel.ts";
import { buildApiStatusResultFromSources } from "./api-status/apiStatusLoaderModel.ts";

const integrations: ApiIntegration[] = [
  {
    apiName: "RxNorm",
    envName: null,
    required: false,
    configured: true,
    ready: true,
    usedFor: ["Drug normalization"],
  },
  {
    apiName: "Gemini API",
    envName: "GEMINI_API_KEY",
    required: true,
    configured: false,
    ready: false,
    usedFor: ["Report generation"],
  },
  {
    apiName: "ClinicalTrials",
    envName: null,
    required: false,
    configured: true,
    ready: true,
    usedFor: ["Trial matching"],
  },
];

const logs: ApiLogSummaryInput[] = [
  {
    apiName: "RxNorm",
    status: "success",
    durationMs: 120,
    errorMessage: null,
    createdAt: "2026-05-19T00:00:00.000Z",
  },
  {
    apiName: "RxNorm",
    status: "success",
    durationMs: 180,
    errorMessage: null,
    createdAt: "2026-05-19T00:01:00.000Z",
  },
  {
    apiName: "ClinicalTrials",
    status: "success",
    durationMs: 3500,
    errorMessage: null,
    createdAt: "2026-05-19T00:02:00.000Z",
  },
  {
    apiName: "ClinicalTrials",
    status: "success",
    durationMs: 3300,
    errorMessage: null,
    createdAt: "2026-05-19T00:03:00.000Z",
  },
];

const rows = buildApiStatusRows({
  integrations,
  logs,
  checkedAt: "2026-05-19T00:04:00.000Z",
});

const rxnorm = rows.find((row) => row.name === "RxNorm");
if (!rxnorm || rxnorm.status !== "정상") {
  throw new Error("successful APIs with low latency and no failures should be 정상.");
}
if (rxnorm.avgMs !== 150 || rxnorm.failRate !== 0) {
  throw new Error("API status rows should calculate average latency and failure rate.");
}

const clinicalTrials = rows.find((row) => row.name === "ClinicalTrials");
if (!clinicalTrials || clinicalTrials.status !== "지연") {
  throw new Error("APIs with average latency over 3000 ms should be 지연.");
}

const gemini = rows.find((row) => row.name === "Gemini API");
if (!gemini || gemini.status !== "미설정" || gemini.authStatus !== "missing") {
  throw new Error("missing required secrets should produce a 미설정 row.");
}

const failedRows = buildApiStatusRows({
  integrations: [integrations[0]!],
  logs: [
    ...logs.slice(0, 1),
    {
      apiName: "RxNorm",
      status: "failed",
      durationMs: 90,
      errorMessage: "HTTP 500",
      createdAt: "2026-05-19T00:05:00.000Z",
    },
  ],
  checkedAt: "2026-05-19T00:06:00.000Z",
});

const failedRxnorm = failedRows[0];
if (failedRxnorm?.status !== "실패" || failedRxnorm.lastError !== "HTTP 500") {
  throw new Error("the newest failed call should mark the API as 실패 and expose the error.");
}
const partialResult = buildApiStatusResultFromSources({
  checkedAt: "2026-05-19T00:07:00.000Z",
  fallbackIntegrations: integrations,
  integrationsResult: { ok: true, integrations },
  logsResult: { ok: false, error: "api_call_logs RLS denied" },
});

const partialGemini = partialResult.rows.find((row) => row.name === "Gemini API");
if (!partialGemini || partialGemini.authStatus !== "missing") {
  throw new Error("log read failures should not erase integration secret status rows.");
}

if (!partialResult.error?.includes("api_call_logs")) {
  throw new Error("log read failures should still be reported as a non-fatal API status warning.");
}
