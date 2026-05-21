import { runPatientAnalysis } from "../../supabase/functions/_shared/analysis/analysisOrchestrator.ts";

const jsonResponse = (body: unknown, init?: ResponseInit) =>
  new Response(JSON.stringify(body), {
    status: init?.status ?? 200,
    headers: { "Content-Type": "application/json" },
  });

const requestedUrls: string[] = [];
const fakeFetch: typeof fetch = async (input) => {
  const url = input.toString();
  requestedUrls.push(url);

  if (url.includes("rxnav.nlm.nih.gov/REST/rxcui.json")) {
    return jsonResponse({ idGroup: { rxnormId: ["495881"] } });
  }
  if (url.includes("rxnav.nlm.nih.gov/REST/rxcui/495881/properties.json")) {
    return jsonResponse({
      properties: {
        rxcui: "495881",
        name: "sorafenib",
        synonym: "",
        tty: "IN",
      },
    });
  }
  if (url.includes("rxnav.nlm.nih.gov/REST/rxcui/495881/related.json")) {
    return jsonResponse({
      relatedGroup: {
        conceptGroup: [{ tty: "BN", conceptProperties: [{ rxcui: "645083", name: "Nexavar" }] }],
      },
    });
  }
  if (url.includes("api.fda.gov/drug/event.json") && url.includes("count=")) {
    return jsonResponse({ results: [{ term: "Hepatic failure", count: 7 }] });
  }
  if (url.includes("api.fda.gov/drug/event.json")) {
    return jsonResponse({
      meta: { results: { total: 1, limit: 1, skip: 0 } },
      results: [
        {
          safetyreportid: "12345",
          receivedate: "20260518",
          serious: "1",
          patient: {
            drug: [{ medicinalproduct: "NEXAVAR", openfda: { generic_name: ["SORAFENIB"] } }],
            reaction: [{ reactionmeddrapt: "Hepatic failure" }],
          },
        },
      ],
    });
  }
  if (url.includes("clinicaltrials.gov/api/v2/studies")) {
    return jsonResponse({
      studies: [
        {
          protocolSection: {
            identificationModule: { nctId: "NCT05123456", briefTitle: "Sorafenib study" },
            statusModule: { overallStatus: "RECRUITING" },
            descriptionModule: { briefSummary: "A sorafenib liver cancer study." },
            eligibilityModule: { eligibilityCriteria: "Inclusion Criteria:\n* Advanced HCC" },
            conditionsModule: { conditions: ["Hepatocellular Carcinoma"] },
            armsInterventionsModule: { interventions: [{ name: "Sorafenib" }] },
            designModule: { phases: ["PHASE2"] },
            contactsLocationsModule: {
              locations: [{ country: "Korea, Republic of", facility: "Seoul Hospital" }],
            },
          },
        },
      ],
    });
  }

  return jsonResponse({ response: { body: { items: { item: [] } } } });
};

const result = await runPatientAnalysis(
  {
    patientId: "PT-0001",
    drugName: "\uB125\uC0AC\uBC14",
    condition: "hepatocellular carcinoma",
  },
  {
    analysisRunId: "00000000-0000-0000-0000-000000000001",
    env: {},
    fetchImpl: fakeFetch,
    now: () => new Date("2026-05-18T12:00:00.000Z"),
  },
);

if (result.normalizedDrugName !== "sorafenib") {
  throw new Error("analysis orchestrator should normalize Korean brand names before API calls.");
}
if (result.status !== "partial_success") {
  throw new Error("missing required public-data key should produce partial_success, not success.");
}
if (
  !result.apiStatuses.some(
    (item) => item.apiName === "NCC_LIVER_DIAGNOSIS" && item.status === "skipped",
  )
) {
  throw new Error(
    "NCC public-data call should be skipped when PUBLIC_DATA_SERVICE_KEY is missing.",
  );
}
if (
  !result.apiStatuses.some(
    (item) => item.apiName === "HIRA_DRUG_INGREDIENT" && item.status === "skipped",
  )
) {
  throw new Error(
    "HIRA public-data call should be skipped when PUBLIC_DATA_SERVICE_KEY is missing.",
  );
}
if (result.adverseEventSignal?.seriousReportCount !== 1) {
  throw new Error("analysis orchestrator should map openFDA serious report counts.");
}
if (result.adverseEventSignal?.topReactions[0]?.reaction !== "Hepatic failure") {
  throw new Error("analysis orchestrator should map openFDA reaction count summaries.");
}
if ((result.trialCandidates[0]?.matchScore ?? 0) < 90) {
  throw new Error("analysis orchestrator should score matching ClinicalTrials.gov candidates.");
}
if (result.trialCandidates[0]?.briefSummary !== "A sorafenib liver cancer study.") {
  throw new Error("analysis orchestrator should preserve ClinicalTrials source summary fields.");
}
if (!result.evidenceItems.some((item) => item.source === "RxNorm")) {
  throw new Error("analysis orchestrator should return RxNorm evidence summaries.");
}
if (!requestedUrls[0]?.includes("rxnav.nlm.nih.gov/REST/rxcui.json")) {
  throw new Error("analysis orchestrator should run RxNorm normalization first.");
}
