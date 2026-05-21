import {
  buildClinicalTrialsSearchUrl,
  calculateTrialMatchScore,
  mapClinicalTrialStudy,
} from "../../supabase/functions/_shared/clients/clinicalTrials.ts";
import {
  buildHiraDrugIngredientUrl,
  mapHiraDrugIngredientItems,
} from "../../supabase/functions/_shared/clients/hiraDrugIngredient.ts";
import {
  buildNccLiverDiagnosisUrl,
  mapNccLiverDiagnosisItems,
} from "../../supabase/functions/_shared/clients/nccLiver.ts";
import {
  buildOpenFdaEventUrl,
  buildOpenFdaReactionCountUrl,
  mapOpenFdaEventSummary,
} from "../../supabase/functions/_shared/clients/openFdaDrugEvent.ts";
import {
  buildRxNormPropertiesUrl,
  buildRxNormRelatedUrl,
  buildRxNormRxcuiUrl,
  normalizeDrugNameForRxNorm,
} from "../../supabase/functions/_shared/clients/rxnorm.ts";

const rxNormName = normalizeDrugNameForRxNorm("\uB125\uC0AC\uBC14");
if (rxNormName !== "sorafenib") {
  throw new Error("Korean brand-name dictionary should map Nexavar to sorafenib.");
}

new URL(buildRxNormRxcuiUrl("sorafenib"));
new URL(buildRxNormPropertiesUrl("495881"));
new URL(buildRxNormRelatedUrl("495881", ["BN", "SBD", "SCD"]));

new URL(
  buildHiraDrugIngredientUrl({
    serviceKey: "test-key",
    gnlNm: "\uC18C\uB77C\uD398\uB2D9",
  }),
);

new URL(
  buildNccLiverDiagnosisUrl({
    serviceKey: "test-key",
    fromYear: 2010,
    toYear: 2019,
  }),
);

new URL(buildOpenFdaEventUrl({ genericName: "sorafenib", limit: 100 }));
new URL(buildOpenFdaReactionCountUrl({ genericName: "sorafenib" }));
new URL(
  buildClinicalTrialsSearchUrl({
    condition: "hepatocellular carcinoma",
    intervention: "sorafenib",
    pageSize: 10,
  }),
);

const hiraItems = mapHiraDrugIngredientItems({
  response: {
    body: {
      items: {
        item: {
          gnlNmCd: "100101AGN",
          gnlNm: "\uC18C\uB77C\uD398\uB2D9",
          divNm: "\uD56D\uC545\uC131\uC885\uC591\uC81C",
        },
      },
    },
  },
});
if (hiraItems[0]?.gnlNmCd !== "100101AGN") {
  throw new Error("HIRA item mapper should normalize singleton item responses to arrays.");
}

const nccRows = mapNccLiverDiagnosisItems({
  response: {
    body: {
      items: {
        item: {
          statsTrgtNm: "C22.0",
          ptAge: "60-64",
          ptSexCd: "M",
          ptCntNmvl: 412,
        },
      },
    },
  },
});
if (nccRows[0]?.statsTrgtNm !== "C22.0") {
  throw new Error("NCC item mapper should normalize singleton item responses to arrays.");
}

const openFdaSummary = mapOpenFdaEventSummary({
  meta: { results: { total: 1, limit: 1, skip: 0 } },
  results: [
    {
      safetyreportid: "12345",
      receivedate: "20260518",
      serious: "1",
      patient: {
        patientsex: "1",
        patientonsetage: "62",
        drug: [{ medicinalproduct: "NEXAVAR", openfda: { generic_name: ["SORAFENIB"] } }],
        reaction: [{ reactionmeddrapt: "Hepatic failure" }],
      },
    },
  ],
});
if (openFdaSummary.seriousReportCount !== 1) {
  throw new Error("openFDA mapper should count serious reports.");
}

const trial = mapClinicalTrialStudy({
  protocolSection: {
    identificationModule: {
      nctId: "NCT05123456",
      briefTitle: "Sorafenib study",
      officialTitle: "A randomized phase 2 sorafenib study",
    },
    statusModule: { overallStatus: "RECRUITING" },
    descriptionModule: {
      briefSummary: "This study evaluates sorafenib in advanced liver cancer.",
    },
    eligibilityModule: {
      eligibilityCriteria:
        "Inclusion Criteria:\n* Advanced HCC\nExclusion Criteria:\n* Prior transplant",
      sex: "ALL",
      minimumAge: "18 Years",
    },
    conditionsModule: { conditions: ["Hepatocellular Carcinoma"] },
    armsInterventionsModule: { interventions: [{ name: "Sorafenib" }] },
    designModule: {
      phases: ["PHASE2"],
      studyType: "INTERVENTIONAL",
      designInfo: {
        allocation: "RANDOMIZED",
        primaryPurpose: "TREATMENT",
        maskingInfo: { masking: "NONE" },
      },
      enrollmentInfo: { count: 120, type: "ESTIMATED" },
    },
    contactsLocationsModule: {
      locations: [{ country: "Korea, Republic of", facility: "Seoul Hospital" }],
    },
  },
  resultsSection: {
    outcomeMeasuresModule: {
      outcomeMeasures: [
        {
          type: "PRIMARY",
          title: "Progression Free Survival",
          paramType: "MEDIAN",
          unitOfMeasure: "months",
          timeFrame: "Up to 12 months",
          groups: [{ id: "OG000", title: "Sorafenib" }],
          denoms: [{ counts: [{ groupId: "OG000", value: "41" }] }],
          classes: [
            {
              categories: [
                {
                  measurements: [
                    {
                      groupId: "OG000",
                      value: "2.9",
                      lowerLimit: "1.7",
                      upperLimit: "5.3",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    adverseEventsModule: {
      eventGroups: [
        {
          title: "Sorafenib",
          seriousNumAffected: 15,
          seriousNumAtRisk: 41,
          otherNumAffected: 41,
          otherNumAtRisk: 41,
        },
      ],
    },
  },
});
if (calculateTrialMatchScore(trial, "hepatocellular carcinoma", "sorafenib") < 90) {
  throw new Error(
    "ClinicalTrials match score should reward condition, intervention, status, and location.",
  );
}
if (trial.briefSummary !== "This study evaluates sorafenib in advanced liver cancer.") {
  throw new Error("ClinicalTrials mapper should preserve source summary fields for AI summaries.");
}
if (trial.eligibilityCriteria?.includes("Advanced HCC") !== true) {
  throw new Error("ClinicalTrials mapper should preserve eligibility criteria for AI summaries.");
}
if (trial.allocation !== "RANDOMIZED" || trial.enrollmentCount !== 120) {
  throw new Error("ClinicalTrials mapper should preserve design and enrollment fields.");
}
if (!trial.resultsAvailable || trial.outcomeMeasures[0]?.measurements[0]?.value !== "2.9") {
  throw new Error("ClinicalTrials mapper should preserve posted outcome results.");
}
if (trial.adverseEventGroups[0]?.seriousNumAffected !== 15) {
  throw new Error("ClinicalTrials mapper should preserve adverse-event group summaries.");
}
