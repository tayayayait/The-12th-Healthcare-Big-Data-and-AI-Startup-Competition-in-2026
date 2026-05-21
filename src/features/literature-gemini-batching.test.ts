import { buildGeminiCategoryAnalysisRequests } from "../../supabase/functions/_shared/evidence/literatureGeminiBatching.ts";

const longAbstract = "advanced hepatocellular carcinoma ".repeat(80);

const batches = buildGeminiCategoryAnalysisRequests(
  {
    cancerType: "hepatocellular_carcinoma",
    stage: "BCLC C",
    drugName: "Regorafenib",
    comorbidities: [],
    maxResultsPerCategory: 5,
  },
  [
    {
      category: "drug_therapy",
      papers: [
        {
          pmid: "1",
          title: "Regorafenib in advanced hepatocellular carcinoma",
          abstract: longAbstract,
          journal: "Test Journal",
          year: 2024,
          evidenceLevel: "rct",
        },
      ],
      overallSummary: "",
      managementDirection: "",
      recommendations: [],
      searchQuery: "",
      totalFound: 1,
    },
    {
      category: "diet_nutrition",
      papers: [
        {
          pmid: "2",
          title: "Nutrition support in liver cancer",
          abstract: longAbstract,
          journal: "Test Journal",
          year: 2023,
          evidenceLevel: "meta_analysis",
        },
      ],
      overallSummary: "",
      managementDirection: "",
      recommendations: [],
      searchQuery: "",
      totalFound: 1,
    },
  ] as any,
);

if (batches.length !== 2) {
  throw new Error("Gemini analysis should be split into one request per category.");
}

if (batches.some((batch) => batch.categories.length !== 1)) {
  throw new Error("Each Gemini batch should contain exactly one category.");
}

if (batches[0].categories[0].papers[0].abstract.length > 300) {
  throw new Error("Gemini batch abstracts should be shortened before the API call.");
}
