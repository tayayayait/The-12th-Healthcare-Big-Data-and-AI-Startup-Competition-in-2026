import {
  buildClinicalTrialsSearchUrl,
  mapClinicalTrialsSearchResult,
  type ClinicalTrialCandidate,
} from "../clients/clinicalTrials.ts";
import { fetchJson, type JsonRecord } from "../clients/common.ts";
import {
  fetchHiraDisease,
  type HiraDiseaseItem,
  type HiraDiseaseOperation,
} from "../clients/hiraDisease.ts";
import {
  buildHiraDrugIngredientUrl,
  getHiraDrugIngredientTotalCount,
  mapHiraDrugIngredientItems,
  readHiraDrugIngredientResultCode,
  readHiraDrugIngredientResultMessage,
  type HiraDrugIngredientItem,
} from "../clients/hiraDrugIngredient.ts";
import {
  fetchHiraDrugUsageStats,
  type HiraDrugUsageItem,
  type HiraDrugUsageOperation,
} from "../clients/hiraDrugUsage.ts";
import {
  buildNccLiverDiagnosisUrl,
  mapNccLiverDiagnosisItems,
  readNccLiverDiagnosisResultCode,
  readNccLiverDiagnosisResultMessage,
  readNccLiverDiagnosisTotalCount,
  type NccLiverDiagnosisItem,
} from "../clients/nccLiver.ts";
import {
  buildOpenFdaEventUrl,
  buildOpenFdaReactionCountUrl,
  mapOpenFdaEventSummary,
  mapOpenFdaReactionCounts,
  type OpenFdaReactionCount,
} from "../clients/openFdaDrugEvent.ts";
import {
  buildRxNormPropertiesUrl,
  buildRxNormRelatedUrl,
  buildRxNormRxcuiUrl,
  mapRxCuiCandidates,
  mapRxNormProperties,
  mapRxNormRelatedConcepts,
  normalizeDrugNameForRxNorm,
  type RxNormProperties,
  type RxNormRelatedConcept,
} from "../clients/rxnorm.ts";

export interface AnalysisFeatureFlags {
  enableNccLiverDiagnosisStats?: boolean;
  enableHiraDrugIngredient?: boolean;
  enableOpenFdaAdverseEvents?: boolean;
  enableRxNormNormalization?: boolean;
  enableClinicalTrialMatching?: boolean;
  enableHiraDrugUsageStats?: boolean;
  enableHiraDiseaseStats?: boolean;
}

export interface HiraDrugUsageOptions {
  operation?: HiraDrugUsageOperation;
  numOfRows?: number;
  pageNo?: number;
  diagYm?: string;
  insupTp?: string;
  cpmdPrscTp?: string;
  meftDivNo?: string;
  atcStep3Cd?: string;
  atcStep4Cd?: string;
  gnlNmCd?: string;
  sidoCd?: string;
  sgguCd?: string;
  clCd?: string;
}

export interface PatientAnalysisRequest {
  patientId: string;
  drugName?: string;
  condition?: string;
  stage?: string;
  analysisOptions?: AnalysisFeatureFlags;
  drugUsageOptions?: HiraDrugUsageOptions;
  diseaseOptions?: HiraDiseaseOptions;
}

export interface HiraDiseaseOptions {
  year?: string | number;
  sickCd?: string;
  sickType?: string;
  medTp?: string;
  searchText?: string;
  diseaseType?: "SICK_CD" | "SICK_NM";
  numOfRows?: number;
  pageNo?: number;
  operations?: HiraDiseaseOperation[];
}

export interface AnalysisEnvironment {
  publicDataServiceKey?: string;
  openFdaApiKey?: string;
  geminiApiKey?: string;
  PUBLIC_DATA_SERVICE_KEY?: string;
  OPENFDA_API_KEY?: string;
}

export interface PatientAnalysisOptions {
  analysisRunId?: string;
  env?: AnalysisEnvironment;
  fetchImpl?: typeof fetch;
  now?: () => Date;
  timeoutMs?: number;
}

export interface AnalysisApiStatus {
  apiName: string;
  status: "success" | "failed" | "skipped";
  httpStatus: number | null;
  durationMs: number | null;
  resultCode?: string | null;
  errorMessage?: string | null;
  sourceUrl?: string;
}

export interface AnalysisEvidenceItem {
  source:
    | "NCC"
    | "HIRA_DISEASE"
    | "HIRA_DRUG_INGREDIENT"
    | "HIRA_DRUG_USAGE"
    | "RxNorm"
    | "openFDA"
    | "ClinicalTrials";
  sourceUrl: string;
  queryJson: JsonRecord;
  responseSummaryJson: JsonRecord;
  limitations: string[];
  retrievedAt: string;
}

export interface AnalysisAdverseEventSignal {
  drugName: string;
  totalReports: number | null;
  seriousReportCount: number | null;
  topReactions: OpenFdaReactionCount[];
}

export interface PatientAnalysisResult {
  patientId: string;
  analysisRunId: string;
  status: "success" | "partial_success" | "failed";
  normalizedDrugName: string;
  rxnorm: {
    rxcuis: string[];
    properties: RxNormProperties | null;
    relatedConcepts: RxNormRelatedConcept[];
  };
  hiraDiseaseStats: {
    nameCode: HiraDiseaseItem[];
    genderAge: HiraDiseaseItem[];
    inpatientOutpatient: HiraDiseaseItem[];
    classes: HiraDiseaseItem[];
    area: HiraDiseaseItem[];
  };
  hiraDrugIngredients: HiraDrugIngredientItem[];
  hiraDrugUsageStats: HiraDrugUsageItem[];
  nccLiverDiagnosisStats: NccLiverDiagnosisItem[];
  adverseEventSignal: AnalysisAdverseEventSignal | null;
  trialCandidates: ClinicalTrialCandidate[];
  evidenceItems: AnalysisEvidenceItem[];
  apiStatuses: AnalysisApiStatus[];
}

const defaultFlags: Required<AnalysisFeatureFlags> = {
  enableNccLiverDiagnosisStats: true,
  enableHiraDrugIngredient: true,
  enableOpenFdaAdverseEvents: true,
  enableRxNormNormalization: true,
  enableClinicalTrialMatching: true,
  enableHiraDrugUsageStats: false,
  enableHiraDiseaseStats: false,
};

const defaultHiraDrugUsageOperation: HiraDrugUsageOperation = "getMeftDivSickList1.2";

const rxNormToHiraIngredientName: Record<string, string> = {
  sorafenib: "\uC18C\uB77C\uD398\uB2D9",
  lenvatinib: "\uB80C\uBC14\uD2F0\uB2D9",
  atezolizumab: "\uC544\uD14C\uC878\uB9AC\uC8FC\uB9D9",
  bevacizumab: "\uBCA0\uBC14\uC2DC\uC8FC\uB9D9",
};

const secretQueryParams = new Set(["ServiceKey", "serviceKey", "api_key"]);

const resolveFlags = (flags?: AnalysisFeatureFlags): Required<AnalysisFeatureFlags> => ({
  ...defaultFlags,
  ...(flags ?? {}),
});

const queryJsonFromUrl = (sourceUrl: string): JsonRecord => {
  const url = new URL(sourceUrl);
  const query: JsonRecord = {};
  url.searchParams.forEach((value, key) => {
    if (!secretQueryParams.has(key)) {
      query[key] = value;
    }
  });
  return query;
};

const successStatus = (
  apiName: string,
  sourceUrl: string,
  httpStatus: number,
  durationMs: number,
  resultCode?: string | null,
): AnalysisApiStatus => ({
  apiName,
  status: "success",
  httpStatus,
  durationMs,
  resultCode,
  sourceUrl,
});

const failedStatus = (
  apiName: string,
  sourceUrl: string,
  httpStatus: number | null,
  durationMs: number | null,
  resultCode: string,
  errorMessage: string,
): AnalysisApiStatus => ({
  apiName,
  status: "failed",
  httpStatus,
  durationMs,
  resultCode,
  errorMessage,
  sourceUrl,
});

const skippedStatus = (
  apiName: string,
  resultCode: string,
  errorMessage: string,
): AnalysisApiStatus => ({
  apiName,
  status: "skipped",
  httpStatus: null,
  durationMs: null,
  resultCode,
  errorMessage,
});

const buildEvidenceItem = (
  source: AnalysisEvidenceItem["source"],
  sourceUrl: string,
  responseSummaryJson: JsonRecord,
  limitations: string[],
  retrievedAt: string,
): AnalysisEvidenceItem => ({
  source,
  sourceUrl,
  queryJson: queryJsonFromUrl(sourceUrl),
  responseSummaryJson,
  limitations,
  retrievedAt,
});

const deriveStatus = (apiStatuses: AnalysisApiStatus[]): PatientAnalysisResult["status"] => {
  const successCount = apiStatuses.filter((item) => item.status === "success").length;
  if (successCount === 0) {
    return "failed";
  }
  if (apiStatuses.some((item) => item.status !== "success")) {
    return "partial_success";
  }
  return "success";
};

const firstText = (...values: Array<string | undefined>): string | undefined =>
  values.find((value) => value !== undefined && value.trim() !== "");

type HiraDrugUsageDimensionParams = Pick<
  HiraDrugUsageOptions,
  "meftDivNo" | "atcStep3Cd" | "atcStep4Cd" | "gnlNmCd" | "sidoCd" | "sgguCd" | "clCd"
>;

type HiraDiseaseStatsKey = keyof PatientAnalysisResult["hiraDiseaseStats"];

const defaultHiraDiseaseOperations: HiraDiseaseOperation[] = [
  "getDissNameCodeList1",
  "getDissByGenderAgeStats1",
  "getDissByHsptlzFrgnStats1",
  "getDissByClassesStats1",
  "getDissByAreaStats1",
];

const hiraDiseaseOperationToKey: Record<HiraDiseaseOperation, HiraDiseaseStatsKey> = {
  getDissNameCodeList1: "nameCode",
  getDissByGenderAgeStats1: "genderAge",
  getDissByHsptlzFrgnStats1: "inpatientOutpatient",
  getDissByClassesStats1: "classes",
  getDissByAreaStats1: "area",
};

const createEmptyHiraDiseaseStats = (): PatientAnalysisResult["hiraDiseaseStats"] => ({
  nameCode: [],
  genderAge: [],
  inpatientOutpatient: [],
  classes: [],
  area: [],
});

const resolveHiraDrugUsageDimensionParams = (
  operation: HiraDrugUsageOperation,
  options: HiraDrugUsageOptions,
  ingredient: HiraDrugIngredientItem | undefined,
): { params: HiraDrugUsageDimensionParams; missingFields: string[] } => {
  const params: HiraDrugUsageDimensionParams = {};
  const missingFields: string[] = [];

  const requireParam = (
    field: keyof HiraDrugUsageDimensionParams,
    value: string | undefined,
  ): void => {
    if (value) {
      params[field] = value;
    } else {
      missingFields.push(field);
    }
  };

  if (operation.startsWith("getMeftDiv")) {
    requireParam("meftDivNo", firstText(options.meftDivNo, ingredient?.meftDivNo));
  }
  if (operation.startsWith("getAtcStp3")) {
    requireParam("atcStep3Cd", options.atcStep3Cd);
  }
  if (operation.startsWith("getAtcStp4")) {
    requireParam("atcStep4Cd", options.atcStep4Cd);
  }
  if (operation.startsWith("getCmpn")) {
    requireParam("gnlNmCd", firstText(options.gnlNmCd, ingredient?.gnlNmCd));
  }

  if (operation.includes("AreaList")) {
    requireParam("sidoCd", options.sidoCd);
    if (options.sgguCd) {
      params.sgguCd = options.sgguCd;
    }
  }
  if (operation.includes("ClList")) {
    requireParam("clCd", options.clCd);
  }

  return { params, missingFields };
};

const resolveHiraDiseaseParams = (
  operation: HiraDiseaseOperation,
  options: HiraDiseaseOptions,
): {
  params: Omit<Parameters<typeof fetchHiraDisease>[0], "serviceKey"> | null;
  missingFields: string[];
} => {
  const common = {
    operation,
    numOfRows: options.numOfRows,
    pageNo: options.pageNo,
  };

  if (operation === "getDissNameCodeList1") {
    const searchText = firstText(options.searchText, options.sickCd);
    const missingFields = ["sickType", "medTp", "searchText"].filter((field) => {
      if (field === "searchText") {
        return !searchText;
      }
      return !options[field as keyof HiraDiseaseOptions];
    });

    return {
      params:
        missingFields.length === 0
          ? {
              ...common,
              sickType: options.sickType,
              medTp: options.medTp,
              diseaseType: options.diseaseType ?? (options.sickCd ? "SICK_CD" : "SICK_NM"),
              searchText,
            }
          : null,
      missingFields,
    };
  }

  const missingFields = ["year", "sickCd", "sickType", "medTp"].filter(
    (field) => !options[field as keyof HiraDiseaseOptions],
  );

  return {
    params:
      missingFields.length === 0
        ? {
            ...common,
            year: options.year,
            sickCd: options.sickCd,
            sickType: options.sickType,
            medTp: options.medTp,
          }
        : null,
    missingFields,
  };
};

export const runPatientAnalysis = async (
  request: PatientAnalysisRequest,
  options: PatientAnalysisOptions = {},
): Promise<PatientAnalysisResult> => {
  const flags = resolveFlags(request.analysisOptions);
  const env = options.env ?? {};
  const fetchImpl = options.fetchImpl;
  const timeoutMs = options.timeoutMs ?? 12000;
  const retrievedAt = (options.now ?? (() => new Date()))().toISOString();
  const analysisRunId = options.analysisRunId ?? crypto.randomUUID();
  const normalizedDrugName = normalizeDrugNameForRxNorm(request.drugName ?? "sorafenib");
  const condition = request.condition ?? "hepatocellular carcinoma";
  const publicDataServiceKey = env.publicDataServiceKey ?? env.PUBLIC_DATA_SERVICE_KEY;
  const openFdaApiKey = env.openFdaApiKey ?? env.OPENFDA_API_KEY;

  const apiStatuses: AnalysisApiStatus[] = [];
  const evidenceItems: AnalysisEvidenceItem[] = [];
  let rxcuis: string[] = [];
  let rxnormProperties: RxNormProperties | null = null;
  let relatedConcepts: RxNormRelatedConcept[] = [];
  let hiraDiseaseStats = createEmptyHiraDiseaseStats();
  let hiraDrugIngredients: HiraDrugIngredientItem[] = [];
  let hiraDrugUsageStats: HiraDrugUsageItem[] = [];
  let nccLiverDiagnosisStats: NccLiverDiagnosisItem[] = [];
  let adverseEventSignal: AnalysisAdverseEventSignal | null = null;
  let trialCandidates: ClinicalTrialCandidate[] = [];

  if (flags.enableRxNormNormalization) {
    const rxcuiUrl = buildRxNormRxcuiUrl(normalizedDrugName);
    const rxcuiResult = await fetchJson<unknown>(rxcuiUrl, { fetchImpl, timeoutMs });
    rxcuis = rxcuiResult.data === null ? [] : mapRxCuiCandidates(rxcuiResult.data);

    if (!rxcuiResult.ok) {
      apiStatuses.push(
        failedStatus(
          "RxNorm",
          rxcuiUrl,
          rxcuiResult.httpStatus || null,
          rxcuiResult.durationMs,
          "RXNORM_HTTP_ERROR",
          rxcuiResult.errorMessage ?? "RxNorm request failed.",
        ),
      );
    } else if (rxcuis.length === 0) {
      apiStatuses.push(
        failedStatus(
          "RxNorm",
          rxcuiUrl,
          rxcuiResult.httpStatus,
          rxcuiResult.durationMs,
          "DRUG_NORMALIZATION_NOT_FOUND",
          "RxNorm did not return an RxCUI candidate.",
        ),
      );
    } else {
      const primaryRxcui = rxcuis[0];
      const propertiesUrl = buildRxNormPropertiesUrl(primaryRxcui);
      const relatedUrl = buildRxNormRelatedUrl(primaryRxcui, ["BN", "SBD", "SCD"]);
      const [propertiesResult, relatedResult] = await Promise.all([
        fetchJson<unknown>(propertiesUrl, { fetchImpl, timeoutMs }),
        fetchJson<unknown>(relatedUrl, { fetchImpl, timeoutMs }),
      ]);

      rxnormProperties =
        propertiesResult.data === null ? null : mapRxNormProperties(propertiesResult.data);
      relatedConcepts =
        relatedResult.data === null ? [] : mapRxNormRelatedConcepts(relatedResult.data);

      apiStatuses.push(
        successStatus("RxNorm", rxcuiUrl, rxcuiResult.httpStatus, rxcuiResult.durationMs),
      );
      evidenceItems.push(
        buildEvidenceItem(
          "RxNorm",
          rxcuiUrl,
          {
            normalizedDrugName,
            rxcuis,
            properties: rxnormProperties,
            relatedConcepts: relatedConcepts.slice(0, 20),
          },
          ["RxNorm does not guarantee one-to-one mapping with Korean HIRA ingredient codes."],
          retrievedAt,
        ),
      );
    }
  }

  if (flags.enableHiraDrugIngredient) {
    if (!publicDataServiceKey) {
      apiStatuses.push(
        skippedStatus(
          "HIRA_DRUG_INGREDIENT",
          "PUBLIC_DATA_SERVICE_KEY_MISSING",
          "PUBLIC_DATA_SERVICE_KEY is required for HIRA drug ingredient lookup.",
        ),
      );
    } else {
      const hiraUrl = buildHiraDrugIngredientUrl({
        serviceKey: publicDataServiceKey,
        gnlNm: rxNormToHiraIngredientName[normalizedDrugName] ?? normalizedDrugName,
      });
      const hiraResult = await fetchJson<unknown>(hiraUrl, { fetchImpl, timeoutMs });
      hiraDrugIngredients =
        hiraResult.data === null ? [] : mapHiraDrugIngredientItems(hiraResult.data);
      const hiraResultCode =
        hiraResult.data === null ? null : readHiraDrugIngredientResultCode(hiraResult.data);
      const hiraResultMessage =
        hiraResult.data === null ? null : readHiraDrugIngredientResultMessage(hiraResult.data);
      const hiraTotalCount =
        hiraResult.data === null ? null : getHiraDrugIngredientTotalCount(hiraResult.data);

      if (
        !hiraResult.ok ||
        (hiraResultCode !== null && hiraResultCode !== "00")
      ) {
        apiStatuses.push(
          failedStatus(
            "HIRA_DRUG_INGREDIENT",
            hiraUrl,
            hiraResult.httpStatus || null,
            hiraResult.durationMs,
            hiraResultCode ??
              (hiraResult.ok ? "HIRA_DRUG_INGREDIENT_NOT_FOUND" : "HIRA_HTTP_ERROR"),
            hiraResult.errorMessage ??
              hiraResultMessage ??
              "HIRA drug ingredient lookup returned no usable rows.",
          ),
        );
      } else {
        apiStatuses.push(
          successStatus(
            "HIRA_DRUG_INGREDIENT",
            hiraUrl,
            hiraResult.httpStatus,
            hiraResult.durationMs,
            hiraResultCode,
          ),
        );
        evidenceItems.push(
          buildEvidenceItem(
            "HIRA_DRUG_INGREDIENT",
            hiraUrl,
            {
              resultCode: hiraResultCode,
              resultMsg: hiraResultMessage,
              totalCount: hiraTotalCount,
              items: hiraDrugIngredients.slice(0, 20),
            },
            ["HIRA ingredient data is reimbursement metadata, not efficacy or safety evidence."],
            retrievedAt,
          ),
        );
      }
    }
  }

  if (flags.enableHiraDrugUsageStats) {
    if (!publicDataServiceKey) {
      apiStatuses.push(
        skippedStatus(
          "HIRA_DRUG_USAGE",
          "PUBLIC_DATA_SERVICE_KEY_MISSING",
          "PUBLIC_DATA_SERVICE_KEY is required for HIRA drug usage statistics.",
        ),
      );
    } else {
      const usageOptions = request.drugUsageOptions ?? {};
      const missingCommonFields = ["diagYm", "insupTp", "cpmdPrscTp"].filter(
        (field) => !usageOptions[field as keyof HiraDrugUsageOptions],
      );
      const operation = usageOptions.operation ?? defaultHiraDrugUsageOperation;
      const { params: dimensionParams, missingFields } = resolveHiraDrugUsageDimensionParams(
        operation,
        usageOptions,
        hiraDrugIngredients[0],
      );
      const allMissingFields = [...missingCommonFields, ...missingFields];

      if (allMissingFields.length > 0) {
        apiStatuses.push(
          skippedStatus(
            "HIRA_DRUG_USAGE",
            "HIRA_DRUG_USAGE_REQUIRED_PARAMS_MISSING",
            `Missing HIRA drug usage parameters: ${allMissingFields.join(", ")}.`,
          ),
        );
      } else {
        const usageResult = await fetchHiraDrugUsageStats(
          {
            serviceKey: publicDataServiceKey,
            operation,
            diagYm: usageOptions.diagYm as string,
            insupTp: usageOptions.insupTp as string,
            cpmdPrscTp: usageOptions.cpmdPrscTp as string,
            numOfRows: usageOptions.numOfRows,
            pageNo: usageOptions.pageNo,
            ...dimensionParams,
          },
          { fetchImpl, timeoutMs },
        );
        const usageResultCode = usageResult.data?.resultCode ?? null;
        const usageResultMessage = usageResult.data?.resultMsg ?? null;
        const usageTotalCount = usageResult.data?.totalCount ?? null;
        hiraDrugUsageStats = usageResult.data?.items ?? [];

        if (!usageResult.ok || usageResultCode !== "00") {
          apiStatuses.push(
            failedStatus(
              "HIRA_DRUG_USAGE",
              usageResult.url,
              usageResult.httpStatus || null,
              usageResult.durationMs,
              usageResultCode ??
                (usageResult.ok ? "HIRA_DRUG_USAGE_INVALID_RESPONSE" : "HIRA_HTTP_ERROR"),
              usageResult.errorMessage ??
                usageResultMessage ??
                "HIRA drug usage lookup returned an unusable response.",
            ),
          );
        } else {
          apiStatuses.push(
            successStatus(
              "HIRA_DRUG_USAGE",
              usageResult.url,
              usageResult.httpStatus,
              usageResult.durationMs,
              usageResultCode,
            ),
          );
          evidenceItems.push(
            buildEvidenceItem(
              "HIRA_DRUG_USAGE",
              usageResult.url,
              {
                operation,
                resultCode: usageResultCode,
                resultMsg: usageResultMessage,
                totalCount: usageTotalCount,
                items: hiraDrugUsageStats.slice(0, 20),
              },
              [
                "HIRA drug usage data is aggregate claims usage data, not efficacy or safety evidence.",
              ],
              retrievedAt,
            ),
          );
        }
      }
    }
  }

  if (flags.enableHiraDiseaseStats) {
    if (!publicDataServiceKey) {
      apiStatuses.push(
        skippedStatus(
          "HIRA_DISEASE",
          "PUBLIC_DATA_SERVICE_KEY_MISSING",
          "PUBLIC_DATA_SERVICE_KEY is required for HIRA disease statistics.",
        ),
      );
    } else {
      const diseaseOptions = request.diseaseOptions ?? {};
      const diseaseOperations =
        diseaseOptions.operations && diseaseOptions.operations.length > 0
          ? diseaseOptions.operations
          : defaultHiraDiseaseOperations;

      for (const operation of diseaseOperations) {
        const { params, missingFields } = resolveHiraDiseaseParams(operation, diseaseOptions);
        const apiName = `HIRA_DISEASE_${operation}`;
        if (params === null) {
          apiStatuses.push(
            skippedStatus(
              apiName,
              "HIRA_DISEASE_REQUIRED_PARAMS_MISSING",
              `Missing HIRA disease parameters: ${missingFields.join(", ")}.`,
            ),
          );
          continue;
        }

        const diseaseResult = await fetchHiraDisease(
          {
            serviceKey: publicDataServiceKey,
            ...params,
          },
          { fetchImpl, timeoutMs },
        );
        const diseaseResultCode = diseaseResult.data?.resultCode ?? null;
        const diseaseResultMessage = diseaseResult.data?.resultMsg ?? null;
        const diseaseTotalCount = diseaseResult.data?.totalCount ?? null;
        const diseaseItems = diseaseResult.data?.items ?? [];

        if (!diseaseResult.ok || diseaseResultCode !== "00") {
          apiStatuses.push(
            failedStatus(
              apiName,
              diseaseResult.url,
              diseaseResult.httpStatus || null,
              diseaseResult.durationMs,
              diseaseResultCode ??
                (diseaseResult.ok ? "HIRA_DISEASE_INVALID_RESPONSE" : "HIRA_HTTP_ERROR"),
              diseaseResult.errorMessage ??
                diseaseResultMessage ??
                "HIRA disease lookup returned an unusable response.",
            ),
          );
        } else {
          const statsKey = hiraDiseaseOperationToKey[operation];
          hiraDiseaseStats[statsKey] = diseaseItems;
          apiStatuses.push(
            successStatus(
              apiName,
              diseaseResult.url,
              diseaseResult.httpStatus,
              diseaseResult.durationMs,
              diseaseResultCode,
            ),
          );
          evidenceItems.push(
            buildEvidenceItem(
              "HIRA_DISEASE",
              diseaseResult.url,
              {
                operation,
                resultCode: diseaseResultCode,
                resultMsg: diseaseResultMessage,
                totalCount: diseaseTotalCount,
                items: diseaseItems.slice(0, 20),
              },
              [
                "HIRA disease data is aggregate claims statistics, not prognosis or patient-level risk evidence.",
              ],
              retrievedAt,
            ),
          );
        }
      }
    }
  }

  if (flags.enableNccLiverDiagnosisStats) {
    if (!publicDataServiceKey) {
      apiStatuses.push(
        skippedStatus(
          "NCC_LIVER_DIAGNOSIS",
          "PUBLIC_DATA_SERVICE_KEY_MISSING",
          "PUBLIC_DATA_SERVICE_KEY is required for NCC liver diagnosis stats.",
        ),
      );
    } else {
      const nccUrl = buildNccLiverDiagnosisUrl({
        serviceKey: publicDataServiceKey,
        centerNm: "\uAD6D\uB9BD\uC554\uC13C\uD130",
        fromYear: 2010,
        toYear: 2019,
      });
      const nccResult = await fetchJson<unknown>(nccUrl, { fetchImpl, timeoutMs });
      nccLiverDiagnosisStats =
        nccResult.data === null ? [] : mapNccLiverDiagnosisItems(nccResult.data);
      const nccResultCode =
        nccResult.data === null ? null : readNccLiverDiagnosisResultCode(nccResult.data);
      const nccResultMessage =
        nccResult.data === null ? null : readNccLiverDiagnosisResultMessage(nccResult.data);
      const nccTotalCount =
        nccResult.data === null ? null : readNccLiverDiagnosisTotalCount(nccResult.data);

      if (
        !nccResult.ok ||
        (nccResultCode !== null && nccResultCode !== "200")
      ) {
        apiStatuses.push(
          failedStatus(
            "NCC_LIVER_DIAGNOSIS",
            nccUrl,
            nccResult.httpStatus || null,
            nccResult.durationMs,
            nccResultCode ?? (nccResult.ok ? "NCC_LIVER_DIAGNOSIS_NOT_FOUND" : "NCC_HTTP_ERROR"),
            nccResult.errorMessage ??
              nccResultMessage ??
              "NCC liver diagnosis lookup returned no usable rows.",
          ),
        );
      } else {
        apiStatuses.push(
          successStatus(
            "NCC_LIVER_DIAGNOSIS",
            nccUrl,
            nccResult.httpStatus,
            nccResult.durationMs,
            nccResultCode,
          ),
        );
        evidenceItems.push(
          buildEvidenceItem(
            "NCC",
            nccUrl,
            {
              resultCode: nccResultCode,
              resultMsg: nccResultMessage,
              totalCount: nccTotalCount,
              items: nccLiverDiagnosisStats.slice(0, 20),
            },
            [
              "NCC liver diagnosis data is aggregate distribution data, not patient-level outcome data.",
            ],
            retrievedAt,
          ),
        );
      }
    }
  }

  if (flags.enableOpenFdaAdverseEvents) {
    const eventUrl = buildOpenFdaEventUrl({
      genericName: normalizedDrugName,
      limit: 100,
      apiKey: openFdaApiKey,
    });
    const reactionCountUrl = buildOpenFdaReactionCountUrl({
      genericName: normalizedDrugName,
      apiKey: openFdaApiKey,
    });
    const [eventResult, reactionCountResult] = await Promise.all([
      fetchJson<unknown>(eventUrl, { fetchImpl, timeoutMs }),
      fetchJson<unknown>(reactionCountUrl, { fetchImpl, timeoutMs }),
    ]);

    if (!eventResult.ok) {
      apiStatuses.push(
        failedStatus(
          "openFDA",
          eventUrl,
          eventResult.httpStatus || null,
          eventResult.durationMs,
          "OPENFDA_HTTP_ERROR",
          eventResult.errorMessage ?? "openFDA drug event request failed.",
        ),
      );
    } else {
      const summary =
        eventResult.data === null
          ? mapOpenFdaEventSummary({})
          : mapOpenFdaEventSummary(eventResult.data);
      const topReactions =
        reactionCountResult.ok && reactionCountResult.data !== null
          ? mapOpenFdaReactionCounts(reactionCountResult.data).slice(0, 10)
          : [];
      adverseEventSignal = {
        drugName: normalizedDrugName,
        totalReports: summary.totalReports,
        seriousReportCount: summary.seriousReportCount,
        topReactions,
      };
      apiStatuses.push(
        successStatus("openFDA", eventUrl, eventResult.httpStatus, eventResult.durationMs),
      );
      evidenceItems.push(
        buildEvidenceItem(
          "openFDA",
          eventUrl,
          {
            totalReports: summary.totalReports,
            returnedCount: summary.returnedCount,
            seriousReportCount: summary.seriousReportCount,
            topReactions,
            reports: summary.reports.slice(0, 20),
          },
          [
            "openFDA adverse events are spontaneous reports and do not establish incidence or causality.",
          ],
          retrievedAt,
        ),
      );
    }
  }

  if (flags.enableClinicalTrialMatching) {
    const trialsUrl = buildClinicalTrialsSearchUrl({
      condition,
      intervention: normalizedDrugName,
      pageSize: 20,
    });
    const trialsResult = await fetchJson<unknown>(trialsUrl, { fetchImpl, timeoutMs });
    if (!trialsResult.ok) {
      apiStatuses.push(
        failedStatus(
          "ClinicalTrials",
          trialsUrl,
          trialsResult.httpStatus || null,
          trialsResult.durationMs,
          "CLINICAL_TRIALS_HTTP_ERROR",
          trialsResult.errorMessage ?? "ClinicalTrials.gov request failed.",
        ),
      );
    } else {
      const mapped =
        trialsResult.data === null
          ? { studies: [] }
          : mapClinicalTrialsSearchResult(trialsResult.data, condition, normalizedDrugName);
      trialCandidates = mapped.studies
        .sort((left, right) => right.matchScore - left.matchScore)
        .slice(0, 20);

      // Phase 2: Gemini Trial Analysis
      if (trialCandidates.length > 0 && env.geminiApiKey) {
        try {
          const { analyzeClinicalTrialsWithGemini } = await import("../clients/gemini.ts");
          const topCandidates = trialCandidates.slice(0, 3);
          const aiResult = await analyzeClinicalTrialsWithGemini(
            {
              cancerType: condition,
              stage: request.stage,
              drugName: normalizedDrugName,
              trials: topCandidates.map((t) => ({
                nctId: t.nctId,
                title: t.title,
                officialTitle: t.officialTitle,
                status: t.status,
                phases: t.phases,
                conditions: t.conditions,
                interventions: t.interventions,
                locations: t.locations,
                matchScore: t.matchScore,
                briefSummary: t.briefSummary,
                detailedDescription: t.detailedDescription,
                eligibilityCriteria: t.eligibilityCriteria,
                studyType: t.studyType,
                allocation: t.allocation,
                interventionModel: t.interventionModel,
                primaryPurpose: t.primaryPurpose,
                masking: t.masking,
                enrollmentCount: t.enrollmentCount,
                enrollmentType: t.enrollmentType,
                sex: t.sex,
                minimumAge: t.minimumAge,
                maximumAge: t.maximumAge,
                healthyVolunteers: t.healthyVolunteers,
                startDate: t.startDate,
                primaryCompletionDate: t.primaryCompletionDate,
                resultsAvailable: t.resultsAvailable,
                outcomeMeasures: t.outcomeMeasures,
                adverseEventGroups: t.adverseEventGroups,
              })),
            },
            env.geminiApiKey,
          );

          aiResult.results.forEach((aiCandidate) => {
            const target = trialCandidates.find((t) => t.nctId === aiCandidate.nctId);
            if (target) {
              target.summaryKo = aiCandidate.summaryKo;
              target.recommendationRationale = aiCandidate.recommendationRationale;
              target.resultSummaryKo = aiCandidate.resultSummaryKo;
              target.resultDetailKo = aiCandidate.resultDetailKo;
            }
          });
        } catch (aiError) {
          console.warn("Gemini clinical trial analysis failed:", aiError);
        }
      }

      apiStatuses.push(
        successStatus(
          "ClinicalTrials",
          trialsUrl,
          trialsResult.httpStatus,
          trialsResult.durationMs,
        ),
      );
      evidenceItems.push(
        buildEvidenceItem(
          "ClinicalTrials",
          trialsUrl,
          {
            candidates: trialCandidates,
            nextPageToken: mapped.nextPageToken,
          },
          ["ClinicalTrials.gov recruitment data can change; verify the source record before use."],
          retrievedAt,
        ),
      );
    }
  }

  return {
    patientId: request.patientId,
    analysisRunId,
    status: deriveStatus(apiStatuses),
    normalizedDrugName,
    rxnorm: {
      rxcuis,
      properties: rxnormProperties,
      relatedConcepts,
    },
    hiraDiseaseStats,
    hiraDrugIngredients,
    hiraDrugUsageStats,
    nccLiverDiagnosisStats,
    adverseEventSignal,
    trialCandidates,
    evidenceItems,
    apiStatuses,
  };
};
