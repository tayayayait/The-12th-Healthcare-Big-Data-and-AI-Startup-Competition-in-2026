import { buildPubMedQuery, type PubMedArticle } from "../../supabase/functions/_shared/clients/pubmed.ts";
import {
  getEvidenceProfile,
  selectEvidenceCandidates,
} from "../../supabase/functions/_shared/evidence/evidenceSelection.ts";

const article = (overrides: Partial<PubMedArticle>): PubMedArticle => ({
  pmid: "0",
  title: "Untitled",
  abstract: "A human clinical study abstract.",
  authors: "",
  journal: "Test Journal",
  year: 2024,
  doi: "",
  pubTypes: ["Clinical Trial"],
  meshTerms: [],
  ...overrides,
});

const hccDrugQuery = buildPubMedQuery({
  cancerType: "hepatocellular_carcinoma",
  drugName: "Regorafenib",
  category: "drug_therapy",
});

const koreanHccDrugQuery = buildPubMedQuery({
  cancerType: "간암",
  drugName: "레고라페닙",
  category: "drug_therapy",
});

for (const expectedTerm of [
  "hepatocellular carcinoma",
  "HCC",
  "Regorafenib",
  "advanced",
]) {
  if (!hccDrugQuery.includes(expectedTerm)) {
    throw new Error(`HCC regorafenib query should include ${expectedTerm}.`);
  }
}

for (const expectedTerm of ["hepatocellular carcinoma", "HCC", "regorafenib"]) {
  if (!koreanHccDrugQuery.includes(expectedTerm)) {
    throw new Error(`Korean HCC/regorafenib query should include ${expectedTerm}.`);
  }
}

const hccProfile = getEvidenceProfile("hepatocellular_carcinoma");
const selected = selectEvidenceCandidates(
  [
    article({
      pmid: "hcc-regorafenib",
      title: "Regorafenib after sorafenib in advanced hepatocellular carcinoma",
      abstract:
        "Adults with advanced hepatocellular carcinoma received regorafenib after sorafenib progression in a randomized trial.",
      pubTypes: ["Randomized Controlled Trial"],
      meshTerms: ["Carcinoma, Hepatocellular", "Regorafenib"],
      year: 2024,
    }),
    article({
      pmid: "colorectal-fruquintinib",
      title: "Fruquintinib in refractory metastatic colorectal cancer",
      abstract:
        "Adults with metastatic colorectal cancer received fruquintinib in a randomized trial.",
      pubTypes: ["Randomized Controlled Trial"],
      meshTerms: ["Colorectal Neoplasms", "Fruquintinib"],
      year: 2025,
    }),
    article({
      pmid: "pediatric-activity",
      title: "Physical activity and mental health in children and adolescents",
      abstract:
        "This pediatric-only systematic review studies children and adolescents with sedentary behavior.",
      pubTypes: ["Systematic Review"],
      meshTerms: ["Child", "Adolescent"],
      year: 2024,
    }),
    article({
      pmid: "animal-only",
      title: "Regorafenib in a mouse xenograft hepatocellular carcinoma model",
      abstract: "Mouse xenograft and cell line experiments evaluated regorafenib.",
      pubTypes: ["Journal Article"],
      meshTerms: ["Mice", "Cell Line"],
      year: 2024,
    }),
    article({
      pmid: "no-abstract",
      title: "Hepatocellular carcinoma nutrition commentary",
      abstract: "",
      pubTypes: ["Comment"],
      meshTerms: ["Carcinoma, Hepatocellular"],
      year: 2024,
    }),
  ],
  {
    profile: hccProfile,
    category: "drug_therapy",
    drugName: "Regorafenib",
    stage: "BCLC C",
    patientAge: 58,
  },
  { limit: 10 },
);

const selectedPmids = selected.map((candidate) => candidate.article.pmid);
if (selectedPmids[0] !== "hcc-regorafenib") {
  throw new Error("Direct HCC regorafenib evidence should be ranked first.");
}

for (const excludedPmid of [
  "colorectal-fruquintinib",
  "pediatric-activity",
  "animal-only",
  "no-abstract",
]) {
  if (selectedPmids.includes(excludedPmid)) {
    throw new Error(`${excludedPmid} should not remain in selected patient evidence candidates.`);
  }
}
