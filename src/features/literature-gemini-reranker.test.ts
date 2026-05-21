import {
  applyFallbackGuidanceToCategory,
  applyGeminiGuidanceToResults,
  hasGeminiPaperGuidance,
  hasVisiblePatientGuidePaper,
  normalizeGeminiGuidanceForCategory,
} from "../../supabase/functions/_shared/evidence/geminiGuidance.ts";
import {
  analyzeLiteratureBatchWithGemini,
  GeminiApiError,
  shouldRetryGeminiWithReducedInput,
} from "../../supabase/functions/_shared/clients/gemini.ts";

const createPaper = (pmid: string): Record<string, any> => ({
  pmid,
  title: `Paper ${pmid}`,
  authors: "",
  journal: "Test Journal",
  year: 2024,
  abstract: "Adults with hepatocellular carcinoma were studied.",
  evidenceLevel: "rct",
  summary: "",
  keyFindings: [],
  relevanceScore: 0.8,
  applicability: "",
  limitations: [],
  source: "PubMed",
});

const results = [
  {
    category: "drug_therapy",
    papers: [createPaper("known-direct"), createPaper("known-excluded")],
    overallSummary: "",
    managementDirection: "",
    recommendations: [],
    searchQuery: "",
    totalFound: 2,
  },
];

applyGeminiGuidanceToResults(
  {
    categories: [
      {
        category: "drug_therapy",
        overallSummary: "Direct evidence exists.",
        managementDirection: "Use the directly applicable paper.",
        recommendations: ["Ask about adverse-event monitoring."],
        papers: [
          {
            pmid: "unknown-pmid",
            translatedTitle: "Unknown paper",
            tldr: "This text must not be applied by index fallback.",
            keyFindings: ["Unknown finding"],
            summary: "Unknown summary",
            applicability: "Unknown applicability",
            applicabilityLevel: "direct",
            applicabilityReason: "Unknown PMID should be ignored.",
            selectedForPatientGuide: true,
            usedForRecommendations: true,
          },
          {
            pmid: "known-direct",
            translatedTitle: "Known direct paper",
            tldr: "Direct paper summary",
            keyFindings: ["Direct finding"],
            summary: "Direct summary",
            applicability: "Directly applies.",
            applicabilityLevel: "direct",
            applicabilityReason: "Cancer type and treatment match.",
            selectedForPatientGuide: true,
            usedForRecommendations: true,
          },
          {
            pmid: "known-excluded",
            translatedTitle: "Known excluded paper",
            tldr: "Excluded paper summary",
            keyFindings: ["Excluded finding"],
            summary: "Excluded summary",
            applicability: "Does not apply.",
            applicabilityLevel: "excluded",
            applicabilityReason: "Different cancer type.",
            exclusionReason: "Different cancer type.",
            selectedForPatientGuide: true,
            usedForRecommendations: true,
          },
        ],
      },
    ],
  },
  results as any,
);

const [directPaper, excludedPaper] = results[0].papers;
if (directPaper.tldr === "This text must not be applied by index fallback.") {
  throw new Error("Gemini guidance with an unknown PMID must not be applied by index fallback.");
}
if (directPaper.applicabilityLevel !== "direct" || directPaper.usedForRecommendations !== true) {
  throw new Error("Direct Gemini guidance should mark the matched paper as usable.");
}
if (
  excludedPaper.applicabilityLevel !== "excluded" ||
  excludedPaper.usedForRecommendations !== false ||
  excludedPaper.selectedForPatientGuide !== false
) {
  throw new Error("Excluded Gemini guidance must not remain selected for patient recommendations.");
}
if (results[0].recommendations.length !== 1) {
  throw new Error("Category recommendations should remain only when usable direct or indirect papers exist.");
}

let capturedPrompt = "";
let capturedUrl = "";
const fakeFetch: typeof fetch = (async (input, init) => {
  capturedUrl = String(input);
  const payload = JSON.parse(String(init?.body));
  capturedPrompt = payload.contents?.[0]?.parts?.[0]?.text ?? "";
  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  categories: [
                    {
                      category: "drug_therapy",
                      overallSummary: "summary",
                      managementDirection: "direction",
                      recommendations: [],
                      papers: [
                        {
                          pmid: "known-direct",
                          translatedTitle: "title",
                          tldr: "tldr",
                          keyFindings: [],
                          summary: "summary",
                          applicability: "applies",
                          applicabilityLevel: "direct",
                          applicabilityReason: "matched",
                          selectedForPatientGuide: true,
                          usedForRecommendations: true,
                        },
                      ],
                    },
                  ],
                }),
              },
            ],
          },
        },
      ],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}) as typeof fetch;

const geminiResponse = await analyzeLiteratureBatchWithGemini(
  {
    cancerType: "hepatocellular_carcinoma",
    stage: "BCLC C",
    drugName: "Regorafenib",
    categories: [
      {
        category: "drug_therapy",
        categoryLabel: "Drug therapy",
        papers: [
          {
            pmid: "known-direct",
            title: "Regorafenib in advanced hepatocellular carcinoma",
            abstract: "Adults with advanced hepatocellular carcinoma received regorafenib.",
            journal: "Test Journal",
            year: 2024,
            evidenceLevel: "rct",
          },
        ],
      },
    ],
  },
  "test-api-key",
  { fetchImpl: fakeFetch },
);

for (const requiredPromptText of [
  "applicabilityLevel",
  "direct | indirect | background | excluded",
  "Do not use excluded papers",
  "category id",
  "patient-specific action guide",
  "not a simple paper summary",
  "Never write raw applicability level words",
]) {
  if (!capturedPrompt.includes(requiredPromptText)) {
    throw new Error(`Gemini reranker prompt should include: ${requiredPromptText}`);
  }
}

if (geminiResponse.categories[0].papers[0].applicabilityLevel !== "direct") {
  throw new Error("Gemini reranker response should preserve paper-level applicability fields.");
}

if (!capturedUrl.includes("gemini-3.1-pro-preview")) {
  throw new Error("Literature reranking should use Gemini 3.1 Pro Preview as the primary PubMed model.");
}

const fallbackModelUrls: string[] = [];
const unavailableThenSuccessFetch: typeof fetch = (async (input) => {
  fallbackModelUrls.push(String(input));
  if (fallbackModelUrls.length === 1) {
    return new Response(
      JSON.stringify({
        error: {
          code: 503,
          message: "This model is currently experiencing high demand.",
          status: "UNAVAILABLE",
        },
      }),
      { status: 503, headers: { "Content-Type": "application/json" } },
    );
  }

  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  categories: [
                    {
                      category: "drug_therapy",
                      overallSummary: "summary",
                      managementDirection: "direction",
                      recommendations: [],
                      papers: [
                        {
                          pmid: "known-direct",
                          tldr: "fallback model result",
                          keyFindings: [],
                          summary: "summary",
                          applicability: "applies",
                          applicabilityLevel: "direct",
                        },
                      ],
                    },
                  ],
                }),
              },
            ],
          },
        },
      ],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}) as typeof fetch;

await analyzeLiteratureBatchWithGemini(
  {
    cancerType: "hepatocellular_carcinoma",
    stage: "BCLC C",
    drugName: "Regorafenib",
    categories: [
      {
        category: "drug_therapy",
        categoryLabel: "Drug therapy",
        papers: [
          {
            pmid: "known-direct",
            title: "Regorafenib in advanced hepatocellular carcinoma",
            abstract: "Adults with advanced hepatocellular carcinoma received regorafenib.",
            journal: "Test Journal",
            year: 2024,
            evidenceLevel: "rct",
          },
        ],
      },
    ],
  },
  "test-api-key",
  { fetchImpl: unavailableThenSuccessFetch },
);

if (
  fallbackModelUrls.length !== 2 ||
  !fallbackModelUrls[0].includes("gemini-3.1-pro-preview") ||
  !fallbackModelUrls[1].includes("gemini-2.5-flash-lite")
) {
  throw new Error("Literature reranking should fall back to the next Gemini model after 503 capacity errors.");
}

const badGatewayFallbackModelUrls: string[] = [];
const badGatewayThenSuccessFetch: typeof fetch = (async (input) => {
  badGatewayFallbackModelUrls.push(String(input));
  if (badGatewayFallbackModelUrls.length === 1) {
    return new Response("<!DOCTYPE html><title>Error 502</title>", {
      status: 502,
      headers: { "Content-Type": "text/html" },
    });
  }

  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  categories: [
                    {
                      category: "surgery",
                      overallSummary: "summary",
                      managementDirection: "direction",
                      recommendations: [],
                      papers: [
                        {
                          pmid: "known-direct",
                          tldr: "bad gateway fallback model result",
                          keyFindings: [],
                          summary: "summary",
                          applicability: "applies",
                          applicabilityLevel: "direct",
                        },
                      ],
                    },
                  ],
                }),
              },
            ],
          },
        },
      ],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}) as typeof fetch;

await analyzeLiteratureBatchWithGemini(
  {
    cancerType: "hepatocellular_carcinoma",
    stage: "BCLC B",
    drugName: "Cabozantinib",
    categories: [
      {
        category: "surgery",
        categoryLabel: "Surgery",
        papers: [
          {
            pmid: "known-direct",
            title: "Surgery in hepatocellular carcinoma",
            abstract: "Adults with hepatocellular carcinoma were studied.",
            journal: "Test Journal",
            year: 2024,
            evidenceLevel: "meta_analysis",
          },
        ],
      },
    ],
  },
  "test-api-key",
  { fetchImpl: badGatewayThenSuccessFetch },
);

if (
  badGatewayFallbackModelUrls.length !== 2 ||
  !badGatewayFallbackModelUrls[0].includes("gemini-3.1-pro-preview") ||
  !badGatewayFallbackModelUrls[1].includes("gemini-2.5-flash-lite")
) {
  throw new Error("Literature reranking should fall back to the next Gemini model after 502 server errors.");
}

const timeoutFallbackModelUrls: string[] = [];
const timeoutThenSuccessFetch: typeof fetch = (async (input) => {
  timeoutFallbackModelUrls.push(String(input));
  if (timeoutFallbackModelUrls.length === 1) {
    throw Object.assign(new Error("aborted"), { name: "AbortError" });
  }

  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  categories: [
                    {
                      category: "drug_therapy",
                      overallSummary: "summary",
                      managementDirection: "direction",
                      recommendations: [],
                      papers: [
                        {
                          pmid: "known-direct",
                          tldr: "timeout fallback model result",
                          keyFindings: [],
                          summary: "summary",
                          applicability: "applies",
                          applicabilityLevel: "direct",
                        },
                      ],
                    },
                  ],
                }),
              },
            ],
          },
        },
      ],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}) as typeof fetch;

await analyzeLiteratureBatchWithGemini(
  {
    cancerType: "hepatocellular_carcinoma",
    stage: "BCLC C",
    drugName: "Regorafenib",
    categories: [
      {
        category: "drug_therapy",
        categoryLabel: "Drug therapy",
        papers: [
          {
            pmid: "known-direct",
            title: "Regorafenib in advanced hepatocellular carcinoma",
            abstract: "Adults with advanced hepatocellular carcinoma received regorafenib.",
            journal: "Test Journal",
            year: 2024,
            evidenceLevel: "rct",
          },
        ],
      },
    ],
  },
  "test-api-key",
  { fetchImpl: timeoutThenSuccessFetch },
);

if (
  timeoutFallbackModelUrls.length !== 2 ||
  !timeoutFallbackModelUrls[0].includes("gemini-3.1-pro-preview") ||
  !timeoutFallbackModelUrls[1].includes("gemini-2.5-flash-lite")
) {
  throw new Error("Literature reranking should fall back to the next Gemini model after primary model timeout.");
}

if (shouldRetryGeminiWithReducedInput(new GeminiApiError(503, "model unavailable", "body", "gemini-3.1-pro-preview"))) {
  throw new Error("503 capacity errors should not retry the same model with reduced input.");
}

if (shouldRetryGeminiWithReducedInput(new GeminiApiError(502, "bad gateway", "body", "gemini-3.1-pro-preview"))) {
  throw new Error("502 server errors should not retry the same model with reduced input.");
}

const fallbackCategory = {
  category: "drug_therapy",
  papers: [createPaper("fallback-1"), createPaper("fallback-2"), createPaper("fallback-3")],
  overallSummary: "",
  managementDirection: "",
  recommendations: [],
};

applyFallbackGuidanceToCategory(fallbackCategory as any, 2, "Gemini timed out in test.");

if (
  fallbackCategory.papers[0].selectedForPatientGuide !== true ||
  fallbackCategory.papers[0].applicabilityLevel !== "indirect"
) {
  throw new Error("Fallback guidance should keep top PubMed candidates visible when Gemini times out.");
}

if (fallbackCategory.papers[2].selectedForPatientGuide !== false) {
  throw new Error("Fallback guidance should not expose papers outside the requested display limit.");
}

if (!fallbackCategory.overallSummary.includes("Gemini")) {
  throw new Error("Fallback guidance should clearly state that AI interpretation was delayed.");
}

const normalizedGuidance = normalizeGeminiGuidanceForCategory(
  {
    categories: [
      {
        category: "약물 치료",
        papers: [{ pmid: "known-direct", applicabilityLevel: "direct" }],
      },
    ],
  },
  "drug_therapy",
);

if (normalizedGuidance.categories?.[0]?.category !== "drug_therapy") {
  throw new Error("Gemini category labels should be normalized to the requested category id.");
}

if (!hasGeminiPaperGuidance(normalizedGuidance)) {
  throw new Error("Gemini guidance with a PMID should be treated as applicable guidance.");
}

if (hasGeminiPaperGuidance({ categories: [{ category: "drug_therapy", papers: [] }] })) {
  throw new Error("Empty Gemini paper guidance should trigger PubMed fallback.");
}

const backgroundOnlyCategory = {
  category: "drug_therapy",
  papers: [
    {
      ...createPaper("background-only"),
      applicabilityLevel: "background",
      selectedForPatientGuide: false,
      usedForRecommendations: false,
    },
  ],
  overallSummary: "",
  managementDirection: "",
  recommendations: [],
};

if (hasVisiblePatientGuidePaper(backgroundOnlyCategory as any)) {
  throw new Error("Background-only Gemini guidance should not count as visible patient-guide evidence.");
}

const rawApplicabilityCategory = {
  category: "drug_therapy",
  papers: [createPaper("raw-direct")],
  overallSummary: "",
  managementDirection: "",
  recommendations: [],
};

applyGeminiGuidanceToResults(
  {
    categories: [
      {
        category: "drug_therapy",
        overallSummary: "summary",
        managementDirection: "direction",
        recommendations: [],
        papers: [
          {
            pmid: "raw-direct",
            tldr: "summary",
            applicability: "direct",
            applicabilityLevel: "direct",
            selectedForPatientGuide: true,
            usedForRecommendations: true,
          },
        ],
      },
    ],
  },
  [rawApplicabilityCategory as any],
);

if (rawApplicabilityCategory.papers[0].applicability === "direct") {
  throw new Error("Raw Gemini applicability labels should not be stored as patient-facing copy.");
}

if (!rawApplicabilityCategory.papers[0].applicability.includes("직접 관련")) {
  throw new Error("Raw direct applicability should be normalized to Korean patient-facing copy.");
}
