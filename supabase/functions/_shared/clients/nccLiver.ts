import {
  asRecord,
  ensureArray,
  fetchJson,
  firstDefined,
  numberValue,
  readPath,
  stringValue,
  type ApiClientResult,
} from "./common.ts";

export const NCC_LIVER_DIAGNOSIS_ENDPOINT = "http://apis.data.go.kr/B551172/Liver13/lvlDiagByType";

export interface NccLiverDiagnosisParams {
  serviceKey: string;
  type?: "json" | "xml";
  pageNo?: number;
  numOfRows?: number;
  centerNm?: string;
  fromYear?: number;
  toYear?: number;
}

export interface NccLiverDiagnosisItem {
  statsMetaNo?: string;
  centerNm?: string;
  critYr?: string;
  ptAge?: string;
  ptSexCd?: string;
  statsTrgtNm?: string;
  ncsNmvl: number | null;
  wholNcsDnmvl: number | null;
  ptCntNmvl: number | null;
  wholPtCntDnmvl: number | null;
}

function encodePublicDataServiceKey(serviceKey: string): string {
  return serviceKey.includes("%") ? serviceKey : encodeURIComponent(serviceKey);
}

export function buildNccLiverDiagnosisUrl(params: NccLiverDiagnosisParams): string {
  const url = new URL(NCC_LIVER_DIAGNOSIS_ENDPOINT);
  url.searchParams.set("type", params.type ?? "json");
  url.searchParams.set("pageNo", String(params.pageNo ?? 1));
  url.searchParams.set("numOfRows", String(params.numOfRows ?? 100));

  if (params.centerNm) {
    url.searchParams.set("centerNm", params.centerNm);
  }
  if (params.fromYear !== undefined) {
    url.searchParams.set("fromYear", String(params.fromYear));
  }
  if (params.toYear !== undefined) {
    url.searchParams.set("toYear", String(params.toYear));
  }

  const query = url.searchParams.toString();
  return `${NCC_LIVER_DIAGNOSIS_ENDPOINT}?serviceKey=${encodePublicDataServiceKey(
    params.serviceKey,
  )}&${query}`;
}

export function mapNccLiverDiagnosisItems(payload: unknown): NccLiverDiagnosisItem[] {
  const rawItems = firstDefined(
    readPath(payload, ["response", "body", "items", "item"]),
    readPath(payload, ["response", "body", "Items", "item"]),
    readPath(payload, ["response", "body", "items"]),
    readPath(payload, ["response", "body", "Items"]),
    readPath(payload, ["items", "item"]),
    readPath(payload, ["Items", "item"]),
    readPath(payload, ["items"]),
    readPath(payload, ["Items"]),
  );

  return ensureArray(rawItems).flatMap((item) => {
    const record = asRecord(item);
    if (!record) {
      return [];
    }

    const mapped: NccLiverDiagnosisItem = {
      statsMetaNo: stringValue(record.statsMetaNo),
      centerNm: stringValue(record.centerNm),
      critYr: stringValue(record.critYr),
      ptAge: stringValue(record.ptAge),
      ptSexCd: stringValue(record.ptSexCd),
      statsTrgtNm: stringValue(record.statsTrgtNm),
      ncsNmvl: numberValue(record.ncsNmvl),
      wholNcsDnmvl: numberValue(record.wholNcsDnmvl),
      ptCntNmvl: numberValue(record.ptCntNmvl),
      wholPtCntDnmvl: numberValue(record.wholPtCntDnmvl),
    };

    return mapped.statsTrgtNm || mapped.ptAge || mapped.ptSexCd ? [mapped] : [];
  });
}

export function readNccLiverDiagnosisResultCode(payload: unknown): string | null {
  return (
    stringValue(
      firstDefined(
        readPath(payload, ["resultCode"]),
        readPath(payload, ["response", "header", "resultCode"]),
        readPath(payload, ["response", "body", "resultCode"]),
        readPath(payload, ["errorCode"]),
      ),
    ) ?? null
  );
}

export function readNccLiverDiagnosisResultMessage(payload: unknown): string | null {
  return (
    stringValue(
      firstDefined(
        readPath(payload, ["resultMsg"]),
        readPath(payload, ["response", "header", "resultMsg"]),
        readPath(payload, ["response", "body", "resultMsg"]),
        readPath(payload, ["errorMsg"]),
      ),
    ) ?? null
  );
}

export function readNccLiverDiagnosisTotalCount(payload: unknown): number | null {
  return numberValue(
    firstDefined(
      readPath(payload, ["totalCount"]),
      readPath(payload, ["response", "body", "totalCount"]),
    ),
  );
}

export function calculateRatio(
  numerator: number | null,
  denominator: number | null,
): number | null {
  if (numerator === null || denominator === null || denominator === 0) {
    return null;
  }
  return numerator / denominator;
}

export async function fetchNccLiverDiagnosisStats(
  params: NccLiverDiagnosisParams,
): Promise<ApiClientResult<NccLiverDiagnosisItem[]>> {
  const result = await fetchJson<unknown>(buildNccLiverDiagnosisUrl(params));
  return {
    ...result,
    data: result.data === null ? [] : mapNccLiverDiagnosisItems(result.data),
  };
}
