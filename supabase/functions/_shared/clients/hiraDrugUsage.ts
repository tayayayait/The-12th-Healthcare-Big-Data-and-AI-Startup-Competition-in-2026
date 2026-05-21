import { numberValue, type ApiClientResult, type JsonRecord } from "./common.ts";

export const HIRA_DRUG_USAGE_BASE_ENDPOINT =
  "http://apis.data.go.kr/B551182/msupUserInfoService1.2";

export const HIRA_DRUG_USAGE_OPERATIONS = [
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
] as const;

export type HiraDrugUsageOperation = (typeof HIRA_DRUG_USAGE_OPERATIONS)[number];

export interface HiraDrugUsageParams {
  serviceKey: string;
  operation: HiraDrugUsageOperation;
  numOfRows?: number;
  pageNo?: number;
  diagYm: string;
  insupTp: string;
  cpmdPrscTp: string;
  meftDivNo?: string;
  atcStep3Cd?: string;
  atcStep4Cd?: string;
  gnlNmCd?: string;
  sidoCd?: string;
  sgguCd?: string;
  clCd?: string;
}

export interface HiraDrugUsageItem {
  diagYm?: string;
  insupTpCd?: string;
  cpmdPrscTpCd?: string;
  meftDivNo?: string;
  meftDivNoNm?: string;
  atcStep3Cd?: string;
  atcStep3CdNm?: string;
  atcStep4Cd?: string;
  atcStep4CdNm?: string;
  gnlNmCd?: string;
  gnlNm?: string;
  sidoCd?: string;
  sidoCdNm?: string;
  sgguCd?: string;
  sgguCdNm?: string;
  clCd?: string;
  clCdNm?: string;
  st3SickSym?: string;
  st3SickSymNm?: string;
  msupUseAmt: number | null;
  totUseQty: number | null;
  raw: JsonRecord;
}

export interface HiraDrugUsageParsedResponse {
  resultCode: string | null;
  resultMsg: string | null;
  numOfRows: number | null;
  pageNo: number | null;
  totalCount: number | null;
  items: HiraDrugUsageItem[];
}

function encodePublicDataServiceKey(serviceKey: string): string {
  return serviceKey.includes("%") ? serviceKey : encodeURIComponent(serviceKey);
}

function setIfPresent(url: URL, key: string, value: string | number | undefined): void {
  if (value !== undefined && value !== "") {
    url.searchParams.set(key, String(value));
  }
}

export function buildHiraDrugUsageUrl(params: HiraDrugUsageParams): string {
  const endpoint = `${HIRA_DRUG_USAGE_BASE_ENDPOINT}/${params.operation}`;
  const url = new URL(endpoint);
  url.searchParams.set("numOfRows", String(params.numOfRows ?? 100));
  url.searchParams.set("pageNo", String(params.pageNo ?? 1));
  url.searchParams.set("diagYm", params.diagYm);
  url.searchParams.set("insupTp", params.insupTp);
  url.searchParams.set("cpmdPrscTp", params.cpmdPrscTp);
  setIfPresent(url, "meftDivNo", params.meftDivNo);
  setIfPresent(url, "atcStep3Cd", params.atcStep3Cd);
  setIfPresent(url, "atcStep4Cd", params.atcStep4Cd);
  setIfPresent(url, "gnlNmCd", params.gnlNmCd);
  setIfPresent(url, "sidoCd", params.sidoCd);
  setIfPresent(url, "sgguCd", params.sgguCd);
  setIfPresent(url, "clCd", params.clCd);

  const query = url.searchParams.toString();
  return `${endpoint}?serviceKey=${encodePublicDataServiceKey(params.serviceKey)}&${query}`;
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

function mapUsageRecord(record: JsonRecord): HiraDrugUsageItem {
  return {
    diagYm: stringField(record, "diagYm"),
    insupTpCd: stringField(record, "insupTpCd"),
    cpmdPrscTpCd: stringField(record, "cpmdPrscTpCd"),
    meftDivNo: stringField(record, "meftDivNo"),
    meftDivNoNm: stringField(record, "meftDivNoNm"),
    atcStep3Cd: stringField(record, "atcStep3Cd"),
    atcStep3CdNm: stringField(record, "atcStep3CdNm"),
    atcStep4Cd: stringField(record, "atcStep4Cd"),
    atcStep4CdNm: stringField(record, "atcStep4CdNm"),
    gnlNmCd: stringField(record, "gnlNmCd"),
    gnlNm: stringField(record, "gnlNm"),
    sidoCd: stringField(record, "sidoCd"),
    sidoCdNm: stringField(record, "sidoCdNm"),
    sgguCd: stringField(record, "sgguCd"),
    sgguCdNm: stringField(record, "sgguCdNm"),
    clCd: stringField(record, "clCd"),
    clCdNm: stringField(record, "clCdNm"),
    st3SickSym: stringField(record, "st3SickSym"),
    st3SickSymNm: stringField(record, "st3SickSymNm"),
    msupUseAmt: numberValue(record.msupUseAmt),
    totUseQty: numberValue(record.totUseQty),
    raw: record,
  };
}

export function parseHiraDrugUsageXml(xmlText: string): HiraDrugUsageParsedResponse {
  const bodyXml = tagBlocks(xmlText, "body")[0] ?? "";
  const itemXmlBlocks = tagBlocks(firstTagText(bodyXml, "items") ?? "", "item");

  return {
    resultCode: firstTagText(xmlText, "resultCode") ?? null,
    resultMsg: firstTagText(xmlText, "resultMsg") ?? null,
    numOfRows: numberValue(firstTagText(bodyXml, "numOfRows")),
    pageNo: numberValue(firstTagText(bodyXml, "pageNo")),
    totalCount: numberValue(firstTagText(bodyXml, "totalCount")),
    items: itemXmlBlocks.map((itemXml) => mapUsageRecord(elementXmlToRecord(itemXml))),
  };
}

export async function fetchHiraDrugUsageStats(
  params: HiraDrugUsageParams,
  options: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<ApiClientResult<HiraDrugUsageParsedResponse>> {
  const url = buildHiraDrugUsageUrl(params);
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
      data: text ? parseHiraDrugUsageXml(text) : null,
    };
  } catch (error) {
    return {
      ok: false,
      url,
      httpStatus: 0,
      durationMs: Date.now() - started,
      data: null,
      errorMessage: error instanceof Error ? error.message : "Unknown HIRA drug usage error",
    };
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}
