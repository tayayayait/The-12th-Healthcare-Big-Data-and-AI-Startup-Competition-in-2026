export interface ApiClientResult<T> {
  ok: boolean;
  url: string;
  httpStatus: number;
  durationMs: number;
  data: T | null;
  errorMessage?: string;
}

export interface FetchJsonOptions {
  timeoutMs?: number;
  headers?: HeadersInit;
  fetchImpl?: typeof fetch;
}

export type JsonRecord = Record<string, unknown>;

export async function fetchJson<T>(
  url: string,
  options: FetchJsonOptions = {},
): Promise<ApiClientResult<T>> {
  const started = Date.now();
  const controller = new AbortController();
  const timer =
    options.timeoutMs === undefined
      ? undefined
      : setTimeout(() => controller.abort(), options.timeoutMs);

  try {
    const response = await (options.fetchImpl ?? fetch)(url, {
      headers: options.headers,
      signal: controller.signal,
    });
    const text = await response.text();
    const data = text ? (JSON.parse(text) as T) : null;

    return {
      ok: response.ok,
      url,
      httpStatus: response.status,
      durationMs: Date.now() - started,
      data,
    };
  } catch (error) {
    return {
      ok: false,
      url,
      httpStatus: 0,
      durationMs: Date.now() - started,
      data: null,
      errorMessage: error instanceof Error ? error.message : "Unknown fetch error",
    };
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export function asRecord(value: unknown): JsonRecord | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  return value as JsonRecord;
}

export function ensureArray<T>(value: T | T[] | null | undefined): T[] {
  if (value === null || value === undefined) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

export function readPath(value: unknown, path: string[]): unknown {
  let current: unknown = value;
  for (const part of path) {
    const record = asRecord(current);
    if (!record || !(part in record)) {
      return undefined;
    }
    current = record[part];
  }
  return current;
}

export function firstDefined(...values: unknown[]): unknown {
  return values.find((value) => value !== undefined && value !== null);
}

export function stringValue(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return undefined;
}

export function numberValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const normalized = value.replaceAll(",", "").trim();
    if (!normalized) {
      return null;
    }
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function compactStrings(values: unknown[]): string[] {
  return values.flatMap((value) => {
    const text = stringValue(value);
    return text === undefined ? [] : [text];
  });
}

export function includesText(values: string[], query: string): boolean {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return false;
  }
  return values.some((value) => value.toLowerCase().includes(normalizedQuery));
}
