import {
  asRecord,
  compactStrings,
  ensureArray,
  fetchJson,
  includesText,
  numberValue,
  readPath,
  stringValue,
  type ApiClientResult,
} from "./common.ts";

export const CLINICAL_TRIALS_STUDIES_ENDPOINT = "https://clinicaltrials.gov/api/v2/studies";

export interface ClinicalTrialsSearchParams {
  condition?: string;
  intervention?: string;
  keyword?: string;
  pageSize?: number;
  pageToken?: string;
  format?: "json";
}

export interface ClinicalTrialLocation {
  country: string;
  facility?: string;
  city?: string;
  status?: string;
}

export interface ClinicalTrialOutcomeMeasurement {
  groupTitle?: string;
  denominator?: string;
  value?: string;
  lowerLimit?: string;
  upperLimit?: string;
  categoryTitle?: string;
  classTitle?: string;
}

export interface ClinicalTrialOutcomeMeasure {
  type?: string;
  title: string;
  description?: string;
  timeFrame?: string;
  paramType?: string;
  unitOfMeasure?: string;
  measurements: ClinicalTrialOutcomeMeasurement[];
}

export interface ClinicalTrialAdverseEventGroup {
  title: string;
  seriousNumAffected?: number;
  seriousNumAtRisk?: number;
  otherNumAffected?: number;
  otherNumAtRisk?: number;
}

export interface ClinicalTrialCandidate {
  nctId: string;
  title: string;
  officialTitle?: string;
  status:
    | "Recruiting"
    | "Not yet recruiting"
    | "Active"
    | "Active, not recruiting"
    | "Completed"
    | "Unknown";
  phases: string[];
  conditions: string[];
  interventions: string[];
  locations: ClinicalTrialLocation[];
  url: string;
  matchScore: number;
  briefSummary?: string;
  detailedDescription?: string;
  eligibilityCriteria?: string;
  studyType?: string;
  allocation?: string;
  interventionModel?: string;
  primaryPurpose?: string;
  masking?: string;
  enrollmentCount?: number;
  enrollmentType?: string;
  sex?: string;
  minimumAge?: string;
  maximumAge?: string;
  healthyVolunteers?: boolean;
  startDate?: string;
  primaryCompletionDate?: string;
  resultsAvailable: boolean;
  outcomeMeasures: ClinicalTrialOutcomeMeasure[];
  adverseEventGroups: ClinicalTrialAdverseEventGroup[];
  summaryKo?: string;
  recommendationRationale?: string;
  resultSummaryKo?: string;
  resultDetailKo?: string;
}

export interface ClinicalTrialsSearchResult {
  studies: ClinicalTrialCandidate[];
  nextPageToken?: string;
}

const STATUS_LABELS: Record<string, ClinicalTrialCandidate["status"]> = {
  ACTIVE: "Active",
  ACTIVE_NOT_RECRUITING: "Active, not recruiting",
  COMPLETED: "Completed",
  NOT_YET_RECRUITING: "Not yet recruiting",
  RECRUITING: "Recruiting",
};

export function buildClinicalTrialsSearchUrl(params: ClinicalTrialsSearchParams): string {
  const url = new URL(CLINICAL_TRIALS_STUDIES_ENDPOINT);
  url.searchParams.set("format", params.format ?? "json");
  url.searchParams.set("pageSize", String(params.pageSize ?? 20));

  if (params.condition) {
    url.searchParams.set("query.cond", params.condition);
  }
  if (params.intervention) {
    url.searchParams.set("query.intr", params.intervention);
  }
  if (params.keyword) {
    url.searchParams.set("query.term", params.keyword);
  }
  if (params.pageToken) {
    url.searchParams.set("pageToken", params.pageToken);
  }

  return url.toString();
}

function statusLabel(value: unknown): ClinicalTrialCandidate["status"] {
  const normalized = stringValue(value)?.toUpperCase();
  if (!normalized) {
    return "Unknown";
  }
  return STATUS_LABELS[normalized] ?? "Unknown";
}

function mapLocations(value: unknown): ClinicalTrialLocation[] {
  return ensureArray(value).flatMap((location) => {
    const record = asRecord(location);
    const country = stringValue(record?.country);
    if (!record || !country) {
      return [];
    }

    return [
      {
        country,
        facility: stringValue(record.facility),
        city: stringValue(record.city),
        status: stringValue(record.status),
      },
    ];
  });
}

function dateStructLabel(value: unknown): string | undefined {
  const record = asRecord(value);
  if (!record) {
    return undefined;
  }
  return stringValue(record.date) ?? stringValue(record.type);
}

function groupTitleMap(groups: unknown): Record<string, string> {
  return ensureArray(groups).reduce<Record<string, string>>((acc, group) => {
    const record = asRecord(group);
    const id = stringValue(record?.id);
    const title = stringValue(record?.title);
    if (id && title) {
      acc[id] = title;
    }
    return acc;
  }, {});
}

function denominatorMap(denoms: unknown): Record<string, string> {
  const counts = ensureArray(denoms).flatMap((denom) => {
    const record = asRecord(denom);
    return ensureArray(record?.counts);
  });

  return counts.reduce<Record<string, string>>((acc, count) => {
    const record = asRecord(count);
    const groupId = stringValue(record?.groupId);
    const value = stringValue(record?.value);
    if (groupId && value) {
      acc[groupId] = value;
    }
    return acc;
  }, {});
}

function mapOutcomeMeasurements(
  outcome: Record<string, unknown>,
  maxMeasurements = 8,
): ClinicalTrialOutcomeMeasurement[] {
  const groups = groupTitleMap(outcome.groups);
  const denominators = denominatorMap(outcome.denoms);
  const measurements: ClinicalTrialOutcomeMeasurement[] = [];

  for (const classItem of ensureArray(outcome.classes)) {
    const classRecord = asRecord(classItem);
    if (!classRecord) {
      continue;
    }
    const classTitle = stringValue(classRecord.title);
    for (const category of ensureArray(classRecord.categories)) {
      const categoryRecord = asRecord(category);
      if (!categoryRecord) {
        continue;
      }
      const categoryTitle = stringValue(categoryRecord.title);
      for (const measurement of ensureArray(categoryRecord.measurements)) {
        const measurementRecord = asRecord(measurement);
        const groupId = stringValue(measurementRecord?.groupId);
        if (!measurementRecord) {
          continue;
        }
        measurements.push({
          groupTitle: groupId ? groups[groupId] : undefined,
          denominator: groupId ? denominators[groupId] : undefined,
          value: stringValue(measurementRecord.value),
          lowerLimit: stringValue(measurementRecord.lowerLimit),
          upperLimit: stringValue(measurementRecord.upperLimit),
          categoryTitle,
          classTitle,
        });
        if (measurements.length >= maxMeasurements) {
          return measurements;
        }
      }
    }
  }

  return measurements;
}

function mapOutcomeMeasures(value: unknown): ClinicalTrialOutcomeMeasure[] {
  return ensureArray(value)
    .flatMap((outcome) => {
      const record = asRecord(outcome);
      const title = stringValue(record?.title);
      if (!record || !title) {
        return [];
      }
      return [
        {
          type: stringValue(record.type),
          title,
          description: stringValue(record.description),
          timeFrame: stringValue(record.timeFrame),
          paramType: stringValue(record.paramType),
          unitOfMeasure: stringValue(record.unitOfMeasure),
          measurements: mapOutcomeMeasurements(record),
        },
      ];
    })
    .slice(0, 5);
}

function mapAdverseEventGroups(value: unknown): ClinicalTrialAdverseEventGroup[] {
  return ensureArray(value)
    .flatMap((group) => {
      const record = asRecord(group);
      const title = stringValue(record?.title);
      if (!record || !title) {
        return [];
      }
      return [
        {
          title,
          seriousNumAffected: numberValue(record.seriousNumAffected) ?? undefined,
          seriousNumAtRisk: numberValue(record.seriousNumAtRisk) ?? undefined,
          otherNumAffected: numberValue(record.otherNumAffected) ?? undefined,
          otherNumAtRisk: numberValue(record.otherNumAtRisk) ?? undefined,
        },
      ];
    })
    .slice(0, 5);
}

export function mapClinicalTrialStudy(study: unknown): ClinicalTrialCandidate {
  const protocol = asRecord(readPath(study, ["protocolSection"])) ?? {};
  const results = asRecord(readPath(study, ["resultsSection"])) ?? {};
  const outcomeMeasures = asRecord(results.outcomeMeasuresModule) ?? {};
  const adverseEvents = asRecord(results.adverseEventsModule) ?? {};
  const identification = asRecord(protocol.identificationModule) ?? {};
  const status = asRecord(protocol.statusModule) ?? {};
  const description = asRecord(protocol.descriptionModule) ?? {};
  const eligibility = asRecord(protocol.eligibilityModule) ?? {};
  const conditions = asRecord(protocol.conditionsModule) ?? {};
  const interventions = asRecord(protocol.armsInterventionsModule) ?? {};
  const design = asRecord(protocol.designModule) ?? {};
  const designInfo = asRecord(design.designInfo) ?? {};
  const maskingInfo = asRecord(designInfo.maskingInfo) ?? {};
  const enrollmentInfo = asRecord(design.enrollmentInfo) ?? {};
  const contactsLocations = asRecord(protocol.contactsLocationsModule) ?? {};
  const nctId = stringValue(identification.nctId) ?? "NCT00000000";

  const interventionNames = ensureArray(interventions.interventions).flatMap((item) => {
    const record = asRecord(item);
    return record ? compactStrings([record.name]) : [];
  });

  return {
    nctId,
    title:
      stringValue(identification.briefTitle) ??
      stringValue(identification.officialTitle) ??
      "Untitled study",
    officialTitle: stringValue(identification.officialTitle),
    status: statusLabel(status.overallStatus),
    phases: compactStrings(ensureArray(design.phases)),
    conditions: compactStrings(ensureArray(conditions.conditions)),
    interventions: interventionNames,
    locations: mapLocations(contactsLocations.locations),
    url: `https://clinicaltrials.gov/study/${encodeURIComponent(nctId)}`,
    matchScore: 0,
    briefSummary: stringValue(description.briefSummary),
    detailedDescription: stringValue(description.detailedDescription),
    eligibilityCriteria: stringValue(eligibility.eligibilityCriteria),
    studyType: stringValue(design.studyType),
    allocation: stringValue(designInfo.allocation),
    interventionModel: stringValue(designInfo.interventionModel),
    primaryPurpose: stringValue(designInfo.primaryPurpose),
    masking: stringValue(maskingInfo.masking),
    enrollmentCount: numberValue(enrollmentInfo.count) ?? undefined,
    enrollmentType: stringValue(enrollmentInfo.type),
    sex: stringValue(eligibility.sex),
    minimumAge: stringValue(eligibility.minimumAge),
    maximumAge: stringValue(eligibility.maximumAge),
    healthyVolunteers:
      typeof eligibility.healthyVolunteers === "boolean"
        ? eligibility.healthyVolunteers
        : undefined,
    startDate: dateStructLabel(status.startDateStruct),
    primaryCompletionDate: dateStructLabel(status.primaryCompletionDateStruct),
    resultsAvailable: Object.keys(results).length > 0,
    outcomeMeasures: mapOutcomeMeasures(outcomeMeasures.outcomeMeasures),
    adverseEventGroups: mapAdverseEventGroups(adverseEvents.eventGroups),
  };
}

export function calculateTrialMatchScore(
  trial: Pick<ClinicalTrialCandidate, "conditions" | "interventions" | "locations" | "status">,
  condition: string,
  intervention: string,
  preferredCountries = ["Korea, Republic of", "United States"],
): number {
  let score = 0;
  if (includesText(trial.conditions, condition)) {
    score += 40;
  }
  if (includesText(trial.interventions, intervention)) {
    score += 30;
  }
  if (
    trial.status === "Recruiting" ||
    trial.status === "Not yet recruiting" ||
    trial.status === "Active, not recruiting"
  ) {
    score += 20;
  }
  if (
    trial.locations.some((location) =>
      preferredCountries.some(
        (country) => location.country.toLowerCase() === country.toLowerCase(),
      ),
    )
  ) {
    score += 10;
  }
  return Math.min(score, 100);
}

export function mapClinicalTrialsSearchResult(
  payload: unknown,
  condition = "",
  intervention = "",
): ClinicalTrialsSearchResult {
  const studies = ensureArray(readPath(payload, ["studies"])).map((study) => {
    const trial = mapClinicalTrialStudy(study);
    return {
      ...trial,
      matchScore: calculateTrialMatchScore(trial, condition, intervention),
    };
  });

  return {
    studies,
    nextPageToken: stringValue(readPath(payload, ["nextPageToken"])),
  };
}

export async function fetchClinicalTrials(
  params: ClinicalTrialsSearchParams,
): Promise<ApiClientResult<ClinicalTrialsSearchResult>> {
  const result = await fetchJson<unknown>(buildClinicalTrialsSearchUrl(params));
  return {
    ...result,
    data:
      result.data === null
        ? { studies: [] }
        : mapClinicalTrialsSearchResult(result.data, params.condition, params.intervention),
  };
}
