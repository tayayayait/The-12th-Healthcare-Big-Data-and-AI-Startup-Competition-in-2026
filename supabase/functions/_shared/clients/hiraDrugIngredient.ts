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

export const HIRA_DRUG_INGREDIENT_ENDPOINT =
  "http://apis.data.go.kr/B551182/msupCmpnMeftInfoService/getMajorCmpnNmCdList";

export interface HiraDrugIngredientParams {
  serviceKey: string;
  pageNo?: number;
  numOfRows?: number;
  gnlNmCd?: string;
  gnlNm?: string;
  meftDivNo?: string;
  divNm?: string;
}

export interface HiraDrugIngredientItem {
  divNm?: string;
  fomnTpNm?: string;
  gnlNm?: string;
  gnlNmCd?: string;
  injcPthNm?: string;
  iqtyTxt?: string;
  meftDivNo?: string;
  unit?: string;
}

function encodePublicDataServiceKey(serviceKey: string): string {
  return serviceKey.includes("%") ? serviceKey : encodeURIComponent(serviceKey);
}

export function buildHiraDrugIngredientUrl(params: HiraDrugIngredientParams): string {
  const url = new URL(HIRA_DRUG_INGREDIENT_ENDPOINT);
  url.searchParams.set("numOfRows", String(params.numOfRows ?? 100));
  url.searchParams.set("pageNo", String(params.pageNo ?? 1));
  url.searchParams.set("_type", "json");

  if (params.gnlNmCd) {
    url.searchParams.set("gnlNmCd", params.gnlNmCd);
  }
  if (params.gnlNm) {
    url.searchParams.set("gnlNm", params.gnlNm);
  }
  if (params.meftDivNo) {
    url.searchParams.set("meftDivNo", params.meftDivNo);
  }
  if (params.divNm) {
    url.searchParams.set("divNm", params.divNm);
  }

  const query = url.searchParams.toString();
  return `${HIRA_DRUG_INGREDIENT_ENDPOINT}?ServiceKey=${encodePublicDataServiceKey(
    params.serviceKey,
  )}&${query}`;
}

export function mapHiraDrugIngredientItems(payload: unknown): HiraDrugIngredientItem[] {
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

    const mapped: HiraDrugIngredientItem = {
      divNm: stringValue(record.divNm),
      fomnTpNm: stringValue(firstDefined(record.fomnTpNm, record.fomnTpCdNm)),
      gnlNm: stringValue(record.gnlNm),
      gnlNmCd: stringValue(record.gnlNmCd),
      injcPthNm: stringValue(firstDefined(record.injcPthNm, record.injcPthCdNm)),
      iqtyTxt: stringValue(record.iqtyTxt),
      meftDivNo: stringValue(record.meftDivNo),
      unit: stringValue(record.unit),
    };

    return Object.values(mapped).some((value) => value !== undefined) ? [mapped] : [];
  });
}

export function readHiraDrugIngredientResultCode(payload: unknown): string | null {
  return (
    stringValue(
      firstDefined(
        readPath(payload, ["response", "header", "resultCode"]),
        readPath(payload, ["header", "resultCode"]),
        readPath(payload, ["resultCode"]),
        readPath(payload, ["errorCode"]),
      ),
    ) ?? null
  );
}

export function readHiraDrugIngredientResultMessage(payload: unknown): string | null {
  return (
    stringValue(
      firstDefined(
        readPath(payload, ["response", "header", "resultMsg"]),
        readPath(payload, ["header", "resultMsg"]),
        readPath(payload, ["resultMsg"]),
        readPath(payload, ["errorMsg"]),
      ),
    ) ?? null
  );
}

export function getHiraDrugIngredientTotalCount(payload: unknown): number | null {
  return numberValue(
    firstDefined(readPath(payload, ["response", "body", "totalCount"]), readPath(payload, ["totalCount"])),
  );
}

export async function fetchHiraDrugIngredients(
  params: HiraDrugIngredientParams,
): Promise<ApiClientResult<HiraDrugIngredientItem[]>> {
  const result = await fetchJson<unknown>(buildHiraDrugIngredientUrl(params));
  return {
    ...result,
    data: result.data === null ? [] : mapHiraDrugIngredientItems(result.data),
  };
}
