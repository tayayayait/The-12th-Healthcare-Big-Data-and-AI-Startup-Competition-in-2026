import type { PubMedArticle } from "../../supabase/functions/_shared/clients/pubmed.ts";
import {
  getEvidenceProfile,
  selectEvidenceCandidates,
  type EvidenceCategory,
} from "../../supabase/functions/_shared/evidence/evidenceSelection.ts";

const article = (pmid: string, overrides: Partial<PubMedArticle>): PubMedArticle => ({
  pmid,
  title: "Untitled",
  abstract: "Adults were studied in a clinical research setting.",
  authors: "",
  journal: "Fixture Journal",
  year: 2025,
  doi: "",
  pubTypes: ["Systematic Review"],
  meshTerms: [],
  ...overrides,
});

const profile = getEvidenceProfile("hepatocellular_carcinoma");

const selectPmids = (category: EvidenceCategory, articles: PubMedArticle[]) =>
  selectEvidenceCandidates(
    articles,
    {
      profile,
      category,
      drugName: "Regorafenib",
      stage: "BCLC C",
      patientAge: 58,
      currentYear: 2026,
    },
    { limit: 5 },
  ).map((candidate) => candidate.article.pmid);

const dietPmids = selectPmids("diet", [
  article("hcc-sarcopenia-nutrition", {
    title: "Nutrition support for sarcopenia in adults with hepatocellular carcinoma and cirrhosis",
    abstract:
      "Adults with hepatocellular carcinoma, cirrhosis, malnutrition and sarcopenia received nutrition support.",
    meshTerms: ["Carcinoma, Hepatocellular", "Liver Cirrhosis", "Malnutrition", "Sarcopenia"],
  }),
  article("obesity-precision-nutrition", {
    title: "Precision nutrition: recent advances in obesity",
    abstract:
      "This review discusses obesity, nutrition genomics, microbiome and personalized diet planning.",
    meshTerms: ["Obesity", "Nutrition"],
  }),
]);

if (dietPmids[0] !== "hcc-sarcopenia-nutrition") {
  throw new Error("HCC nutrition evidence should outrank generic obesity nutrition evidence.");
}
if (dietPmids.includes("obesity-precision-nutrition")) {
  throw new Error("Generic obesity precision nutrition should not remain in HCC diet candidates.");
}

const lifestylePmids = selectPmids("lifestyle", [
  article("hcc-exercise-frailty", {
    title: "Exercise and frailty in adults with hepatocellular carcinoma and cirrhosis",
    abstract:
      "Adults with hepatocellular carcinoma and cirrhosis performed exercise interventions for frailty and quality of life.",
    meshTerms: ["Carcinoma, Hepatocellular", "Exercise", "Frailty"],
  }),
  article("children-sedentary-behavior", {
    title: "Physical activity and sedentary behavior in children and adolescents",
    abstract:
      "This pediatric-only meta-analysis evaluates children and adolescents with sedentary behavior.",
    meshTerms: ["Child", "Adolescent"],
  }),
]);

if (lifestylePmids.includes("children-sedentary-behavior")) {
  throw new Error("Pediatric-only lifestyle evidence should not remain for an adult patient.");
}

const drugPmids = selectPmids("drug_therapy", [
  article("hcc-regorafenib", {
    title: "Regorafenib after sorafenib in advanced hepatocellular carcinoma",
    abstract:
      "Adults with advanced hepatocellular carcinoma received regorafenib after sorafenib progression.",
    pubTypes: ["Randomized Controlled Trial"],
    meshTerms: ["Carcinoma, Hepatocellular", "Regorafenib"],
  }),
  article("colorectal-fruquintinib", {
    title: "Fruquintinib in refractory metastatic colorectal cancer",
    abstract: "Adults with metastatic colorectal cancer received fruquintinib.",
    pubTypes: ["Randomized Controlled Trial"],
    meshTerms: ["Colorectal Neoplasms", "Fruquintinib"],
  }),
]);

if (drugPmids.includes("colorectal-fruquintinib")) {
  throw new Error("Colorectal drug trials should not remain for HCC regorafenib guidance.");
}

const surgeryPmids = selectPmids("surgery", [
  article("hcc-hepatectomy-bclc", {
    title: "Hepatectomy and resection selection in hepatocellular carcinoma by BCLC stage",
    abstract:
      "Adults with hepatocellular carcinoma were evaluated for hepatectomy, resection and BCLC stage selection.",
    meshTerms: ["Carcinoma, Hepatocellular", "Hepatectomy"],
  }),
  article("net-liver-metastases", {
    title: "Liver resection for liver metastases from neuroendocrine tumors",
    abstract:
      "Patients with liver metastases from neuroendocrine tumors were evaluated for liver resection.",
    meshTerms: ["Neuroendocrine Tumors", "Liver Metastases"],
  }),
]);

if (surgeryPmids.includes("net-liver-metastases")) {
  throw new Error("Neuroendocrine liver-metastasis surgery evidence should not remain for primary HCC.");
}

