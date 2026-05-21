import {
  buildApiStatusRows,
  type ApiIntegration,
  type ApiLogSummaryInput,
  type ApiStatusRow,
} from "./apiStatusModel.ts";

type SourceResult<T> = { ok: true; value: T } | { ok: false; error: string };

export type IntegrationSourceResult =
  | { ok: true; integrations: ApiIntegration[] }
  | { ok: false; error: string };

export interface ApiStatusLoaderResult {
  rows: ApiStatusRow[];
  checkedAt: string;
  error?: string;
}

interface BuildApiStatusResultFromSourcesInput {
  checkedAt: string;
  fallbackIntegrations: ApiIntegration[];
  integrationsResult: IntegrationSourceResult;
  logsResult: SourceResult<ApiLogSummaryInput[]>;
}

export const buildApiStatusResultFromSources = ({
  checkedAt,
  fallbackIntegrations,
  integrationsResult,
  logsResult,
}: BuildApiStatusResultFromSourcesInput): ApiStatusLoaderResult => {
  const integrations = integrationsResult.ok
    ? integrationsResult.integrations
    : fallbackIntegrations;
  const logs = logsResult.ok ? logsResult.value : [];
  const errors = [
    integrationsResult.ok ? null : integrationsResult.error,
    logsResult.ok ? null : logsResult.error,
  ].filter((error): error is string => Boolean(error));

  return {
    checkedAt,
    rows: buildApiStatusRows({ integrations, logs, checkedAt }),
    ...(errors.length > 0 ? { error: errors.join(" / ") } : {}),
  };
};
