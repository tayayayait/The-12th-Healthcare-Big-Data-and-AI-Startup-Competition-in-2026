import { numberValue, type ApiClientResult, type JsonRecord } from "./common.ts";

export const HIRA_DISEASE_BASE_ENDPOINT = "http://apis.data.go.kr/B551182/diseaseInfoService1";

export const HIRA_DISEASE_OPERATIONS = [
  "getDissNameCodeList1",
  "getDissByGenderAgeStats1",
  "getDissByHsptlzFrgnStats1",
  "getDissByClassesStats1",
  "getDissByAreaStats1",
] as const;

export type HiraDiseaseOperation = (typeof HIRA_DISEASE_OPERATIONS)[number];

export interface HiraDiseaseParams {
  serviceKey: string;
  operation: HiraDiseaseOperation;
  pageNo?: number;
  numOfRows?: number;
  sickType?: string;
  medTp?: string;
  diseaseType?: "SICK_CD" | "SICK_NM";
  searchText?: string;
  year?: string | number;
  sickCd?: string;
}

export interface HiraDiseaseItem {
  sickCd?: string;
  sickEngNm?: string;
  sickNm?: string;
  sex?: string;
  age?: string;
  inpatOpat?: string;
  grade?: string;
  lcName?: string;
  ptntCnt: number | null;
  vstDdcnt: number | null;
  specCnt: number | null;
  rvdRpeTamtAmt: number | null;
  rvdInsupBrdnAmt: number | null;
  raw: JsonRecord;
}

export interface HiraDiseaseParsedResponse {
  resultCode: string | null;
  resultMsg: string | null;
  numOfRows: number | null;
  pageNo: number | null;
  totalCount: number | null;
  items: HiraDiseaseItem[];
}

function encodePublicDataServiceKey(serviceKey: string): string {
  return serviceKey.includes("%") ? serviceKey : encodeURIComponent(serviceKey);
}

function setIfPresent(url: URL, key: string, value: string | number | undefined): void {
  if (value !== undefined && value !== "") {
    url.searchParams.set(key, String(value));
  }
}

export function buildHiraDiseaseUrl(params: HiraDiseaseParams): string {
  const endpoint = `${HIRA_DISEASE_BASE_ENDPOINT}/${params.operation}`;
  const url = new URL(endpoint);
  url.searchParams.set("numOfRows", String(params.numOfRows ?? 100));
  url.searchParams.set("pageNo", String(params.pageNo ?? 1));
  setIfPresent(url, "sickType", params.sickType);
  setIfPresent(url, "medTp", params.medTp);
  setIfPresent(url, "diseaseType", params.diseaseType);
  setIfPresent(url, "searchText", params.searchText);
  setIfPresent(url, "year", params.year);
  setIfPresent(url, "sickCd", params.sickCd);

  const query = url.searchParams.toString();
  return `${endpoint}?ServiceKey=${encodePublicDataServiceKey(params.serviceKey)}&${query}`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function decodeXmlText(value: string): string {
  return value
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .trim();
}

function firstTagText(xmlText: string, tagName: string): string | undefined {
  const pattern = new RegExp(`<${escapeRegExp(tagName)}>([\\s\\S]*?)<\\/${escapeRegExp(tagName)}>`);
  const match = xmlText.match(pattern);
  return match?.[1] ? decodeXmlText(match[1]) || undefined : undefined;
}

function tagBlocks(xmlText: string, tagName: string): string[] {
  const pattern = new RegExp(
    `<${escapeRegExp(tagName)}>([\\s\\S]*?)<\\/${escapeRegExp(tagName)}>`,
    "g",
  );
  return Array.from(xmlText.matchAll(pattern), (match) => match[1] ?? "");
}

function elementXmlToRecord(xmlText: string): JsonRecord {
  const record: JsonRecord = {};
  const childPattern = /<([A-Za-z0-9_]+)>([\s\S]*?)<\/\1>/g;
  for (const match of xmlText.matchAll(childPattern)) {
    const key = match[1];
    const text = decodeXmlText(match[2] ?? "");
    if (text !== "") {
      record[key] = text;
    }
  }
  return record;
}

function stringField(record: JsonRecord, key: string): string | undefined {
  const value = record[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function mapDiseaseRecord(record: JsonRecord): HiraDiseaseItem {
  return {
    sickCd: stringField(record, "sickCd"),
    sickEngNm: stringField(record, "sickEngNm"),
    sickNm: stringField(record, "sickNm"),
    sex: stringField(record, "sex"),
    age: stringField(record, "age"),
    inpatOpat: stringField(record, "inpatOpat"),
    grade: stringField(record, "grade"),
    lcName: stringField(record, "lcName"),
    ptntCnt: numberValue(record.ptntCnt),
    vstDdcnt: numberValue(record.vstDdcnt),
    specCnt: numberValue(record.specCnt),
    rvdRpeTamtAmt: numberValue(record.rvdRpeTamtAmt),
    rvdInsupBrdnAmt: numberValue(record.rvdInsupBrdnAmt),
    raw: record,
  };
}

export function parseHiraDiseaseXml(xmlText: string): HiraDiseaseParsedResponse {
  const bodyXml = tagBlocks(xmlText, "body")[0] ?? "";
  const itemXmlBlocks = tagBlocks(firstTagText(bodyXml, "items") ?? "", "item");

  return {
    resultCode: firstTagText(xmlText, "resultCode") ?? null,
    resultMsg: firstTagText(xmlText, "resultMsg") ?? null,
    numOfRows: numberValue(firstTagText(bodyXml, "numOfRows")),
    pageNo: numberValue(firstTagText(bodyXml, "pageNo")),
    totalCount: numberValue(firstTagText(bodyXml, "totalCount")),
    items: itemXmlBlocks.map((itemXml) => mapDiseaseRecord(elementXmlToRecord(itemXml))),
  };
}

export async function fetchHiraDisease(
  params: HiraDiseaseParams,
  options: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<ApiClientResult<HiraDiseaseParsedResponse>> {
  const url = buildHiraDiseaseUrl(params);
  const started = Date.now();
  const controller = new AbortController();
  const timer =
    options.timeoutMs === undefined
      ? undefined
      : setTimeout(() => controller.abort(), options.timeoutMs);

  try {
    const response = await (options.fetchImpl ?? fetch)(url, {
      signal: controller.signal,
    });
    const text = await response.text();
    return {
      ok: response.ok,
      url,
      httpStatus: response.status,
      durationMs: Date.now() - started,
      data: text ? parseHiraDiseaseXml(text) : null,
    };
  } catch (error) {
    return {
      ok: false,
      url,
      httpStatus: 0,
      durationMs: Date.now() - started,
      data: null,
      errorMessage: error instanceof Error ? error.message : "Unknown HIRA disease error",
    };
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}
