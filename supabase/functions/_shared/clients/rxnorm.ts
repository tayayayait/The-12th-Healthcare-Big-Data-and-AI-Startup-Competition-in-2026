import {
  asRecord,
  compactStrings,
  ensureArray,
  fetchJson,
  readPath,
  stringValue,
  type ApiClientResult,
} from "./common.ts";

export const RXNORM_BASE_URL = "https://rxnav.nlm.nih.gov/REST";

export const KOREAN_BRAND_TO_RXNORM_NAME: Record<string, string> = {
  "\uB125\uC0AC\uBC14": "sorafenib",
  "\uB80C\uBE44\uB9C8": "lenvatinib",
  "\uD2F0\uC3B8\uD2B8\uB9AD": "atezolizumab",
  "\uC544\uBC14\uC2A4\uD2F4": "bevacizumab",
};

export interface RxNormProperties {
  rxcui?: string;
  name?: string;
  synonym?: string;
  tty?: string;
  language?: string;
  suppress?: string;
  umlscui?: string;
}

export interface RxNormRelatedConcept extends RxNormProperties {
  tty?: string;
}

export function normalizeDrugNameForRxNorm(drugName: string): string {
  const trimmed = drugName.trim();
  return KOREAN_BRAND_TO_RXNORM_NAME[trimmed] ?? trimmed.toLowerCase();
}

export function buildRxNormRxcuiUrl(drugName: string): string {
  const url = new URL(`${RXNORM_BASE_URL}/rxcui.json`);
  url.searchParams.set("name", normalizeDrugNameForRxNorm(drugName));
  return url.toString();
}

export function buildRxNormPropertiesUrl(rxcui: string): string {
  return `${RXNORM_BASE_URL}/rxcui/${encodeURIComponent(rxcui)}/properties.json`;
}

export function buildRxNormRelatedUrl(rxcui: string, termTypes: string[]): string {
  const tty = termTypes.map((termType) => encodeURIComponent(termType)).join("+");
  return `${RXNORM_BASE_URL}/rxcui/${encodeURIComponent(rxcui)}/related.json?tty=${tty}`;
}

export function mapRxCuiCandidates(payload: unknown): string[] {
  const candidates = readPath(payload, ["idGroup", "rxnormId"]);
  return compactStrings(ensureArray(candidates));
}

export function mapRxNormProperties(payload: unknown): RxNormProperties | null {
  const properties = asRecord(readPath(payload, ["properties"]));
  if (!properties) {
    return null;
  }

  return {
    rxcui: stringValue(properties.rxcui),
    name: stringValue(properties.name),
    synonym: stringValue(properties.synonym),
    tty: stringValue(properties.tty),
    language: stringValue(properties.language),
    suppress: stringValue(properties.suppress),
    umlscui: stringValue(properties.umlscui),
  };
}

export function mapRxNormRelatedConcepts(payload: unknown): RxNormRelatedConcept[] {
  const conceptGroups = ensureArray(readPath(payload, ["relatedGroup", "conceptGroup"]));

  return conceptGroups.flatMap((group) => {
    const groupRecord = asRecord(group);
    if (!groupRecord) {
      return [];
    }

    const groupTty = stringValue(groupRecord.tty);
    return ensureArray(groupRecord.conceptProperties).flatMap((concept) => {
      const conceptRecord = asRecord(concept);
      if (!conceptRecord) {
        return [];
      }

      return [
        {
          rxcui: stringValue(conceptRecord.rxcui),
          name: stringValue(conceptRecord.name),
          synonym: stringValue(conceptRecord.synonym),
          tty: stringValue(conceptRecord.tty) ?? groupTty,
          language: stringValue(conceptRecord.language),
          suppress: stringValue(conceptRecord.suppress),
          umlscui: stringValue(conceptRecord.umlscui),
        },
      ];
    });
  });
}

export async function fetchRxCuiCandidates(drugName: string): Promise<ApiClientResult<string[]>> {
  const result = await fetchJson<unknown>(buildRxNormRxcuiUrl(drugName));
  return {
    ...result,
    data: result.data === null ? [] : mapRxCuiCandidates(result.data),
  };
}
