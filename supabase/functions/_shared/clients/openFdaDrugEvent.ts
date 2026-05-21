import {
  asRecord,
  compactStrings,
  ensureArray,
  fetchJson,
  numberValue,
  readPath,
  stringValue,
  type ApiClientResult,
} from "./common.ts";

export const OPENFDA_DRUG_EVENT_ENDPOINT = "https://api.fda.gov/drug/event.json";

export interface OpenFdaEventParams {
  genericName: string;
  limit?: number;
  skip?: number;
  sort?: string;
  apiKey?: string;
  fallbackMedicinalProduct?: boolean;
}

export interface OpenFdaEventReport {
  safetyReportId?: string;
  receivedDate?: string;
  serious: boolean;
  patientSex?: string;
  patientOnsetAge?: string;
  medicinalProducts: string[];
  genericNames: string[];
  reactions: string[];
}

export interface OpenFdaEventSummary {
  totalReports: number | null;
  returnedCount: number;
  seriousReportCount: number;
  reports: OpenFdaEventReport[];
}

export interface OpenFdaReactionCount {
  reaction: string;
  count: number;
}

function openFdaDrugSearch(params: OpenFdaEventParams): string {
  const normalizedName = params.genericName.trim().toUpperCase();
  const field = params.fallbackMedicinalProduct
    ? "patient.drug.medicinalproduct"
    : "patient.drug.openfda.generic_name.exact";
  return `${field}:"${normalizedName}"`;
}

export function buildOpenFdaEventUrl(params: OpenFdaEventParams): string {
  const url = new URL(OPENFDA_DRUG_EVENT_ENDPOINT);
  if (params.apiKey) {
    url.searchParams.set("api_key", params.apiKey);
  }
  url.searchParams.set("search", openFdaDrugSearch(params));
  url.searchParams.set("limit", String(params.limit ?? 100));
  if (params.skip !== undefined) {
    url.searchParams.set("skip", String(params.skip));
  }
  if (params.sort) {
    url.searchParams.set("sort", params.sort);
  }
  return url.toString();
}

export function buildOpenFdaReactionCountUrl(params: OpenFdaEventParams): string {
  const url = new URL(OPENFDA_DRUG_EVENT_ENDPOINT);
  if (params.apiKey) {
    url.searchParams.set("api_key", params.apiKey);
  }
  url.searchParams.set("search", openFdaDrugSearch(params));
  url.searchParams.set("count", "patient.reaction.reactionmeddrapt.exact");
  return url.toString();
}

function isSerious(value: unknown): boolean {
  return value === "1" || value === 1 || value === true;
}

function mapOpenFdaReport(report: unknown): OpenFdaEventReport | null {
  const record = asRecord(report);
  if (!record) {
    return null;
  }

  const patient = asRecord(record.patient);
  const drugs = ensureArray(patient?.drug);
  const reactions = ensureArray(patient?.reaction);

  const medicinalProducts = drugs.flatMap((drug) => {
    const drugRecord = asRecord(drug);
    return drugRecord ? compactStrings([drugRecord.medicinalproduct]) : [];
  });

  const genericNames = drugs.flatMap((drug) => {
    const drugRecord = asRecord(drug);
    if (!drugRecord) {
      return [];
    }
    return compactStrings(ensureArray(readPath(drugRecord, ["openfda", "generic_name"])));
  });

  return {
    safetyReportId: stringValue(record.safetyreportid),
    receivedDate: stringValue(record.receivedate),
    serious: isSerious(record.serious),
    patientSex: stringValue(patient?.patientsex),
    patientOnsetAge: stringValue(patient?.patientonsetage),
    medicinalProducts,
    genericNames,
    reactions: reactions.flatMap((reaction) => {
      const reactionRecord = asRecord(reaction);
      return reactionRecord ? compactStrings([reactionRecord.reactionmeddrapt]) : [];
    }),
  };
}

export function mapOpenFdaEventSummary(payload: unknown): OpenFdaEventSummary {
  const reports = ensureArray(readPath(payload, ["results"])).flatMap((report) => {
    const mapped = mapOpenFdaReport(report);
    return mapped ? [mapped] : [];
  });

  return {
    totalReports: numberValue(readPath(payload, ["meta", "results", "total"])),
    returnedCount: reports.length,
    seriousReportCount: reports.filter((report) => report.serious).length,
    reports,
  };
}

export function mapOpenFdaReactionCounts(payload: unknown): OpenFdaReactionCount[] {
  return ensureArray(readPath(payload, ["results"])).flatMap((item) => {
    const record = asRecord(item);
    const reaction = stringValue(record?.term);
    const count = numberValue(record?.count);
    return reaction && count !== null ? [{ reaction, count }] : [];
  });
}

export async function fetchOpenFdaEventSummary(
  params: OpenFdaEventParams,
): Promise<ApiClientResult<OpenFdaEventSummary>> {
  const result = await fetchJson<unknown>(buildOpenFdaEventUrl(params));
  return {
    ...result,
    data: result.data === null ? mapOpenFdaEventSummary({}) : mapOpenFdaEventSummary(result.data),
  };
}
