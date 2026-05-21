export type EvidenceCategory = "diet" | "lifestyle" | "drug_therapy" | "surgery";

export interface EvidenceProfile {
  canonicalCondition: string;
  conditionAliases: string[];
  broaderConditionTerms: string[];
  stageTerms: string[];
  treatmentAliases: Record<string, string[]>;
  categoryTerms: Record<EvidenceCategory, string[]>;
  knownMismatchTerms: string[];
}

const DEFAULT_CATEGORY_TERMS: Record<EvidenceCategory, string[]> = {
  diet: ["diet", "nutrition", "nutritional support", "malnutrition", "sarcopenia"],
  lifestyle: ["exercise", "physical activity", "lifestyle", "quality of life", "frailty"],
  drug_therapy: ["drug therapy", "systemic therapy", "treatment outcome", "adverse events"],
  surgery: ["surgery", "surgical procedure", "hepatectomy", "resection", "transplantation"],
};

const HCC_PROFILE: EvidenceProfile = {
  canonicalCondition: "hepatocellular carcinoma",
  conditionAliases: [
    "hepatocellular carcinoma",
    "carcinoma, hepatocellular",
    "HCC",
    "liver cancer",
    "liver neoplasm",
  ],
  broaderConditionTerms: ["cirrhosis", "chronic liver disease", "liver disease"],
  stageTerms: [
    "advanced",
    "unresectable",
    "bclc c",
    "barcelona clinic liver cancer c",
    "vascular invasion",
    "extrahepatic spread",
    "sorafenib",
  ],
  treatmentAliases: {
    regorafenib: ["regorafenib", "stivarga"],
    레고라페닙: ["regorafenib", "stivarga", "레고라페닙"],
    sorafenib: ["sorafenib", "nexavar"],
    소라페닙: ["sorafenib", "nexavar", "소라페닙"],
    lenvatinib: ["lenvatinib", "lenvima"],
    렌바티닙: ["lenvatinib", "lenvima", "렌바티닙"],
    렌비마: ["lenvatinib", "lenvima", "렌비마"],
    cabozantinib: ["cabozantinib", "cabometyx"],
    atezolizumab: ["atezolizumab", "tecentriq"],
    bevacizumab: ["bevacizumab", "avastin"],
    durvalumab: ["durvalumab", "imfinzi"],
    tremelimumab: ["tremelimumab", "imjudo"],
  },
  categoryTerms: {
    diet: [
      "nutrition",
      "nutritional support",
      "malnutrition",
      "sarcopenia",
      "frailty",
      "protein",
      "cirrhosis",
    ],
    lifestyle: [
      "exercise",
      "physical activity",
      "frailty",
      "sarcopenia",
      "quality of life",
      "cirrhosis",
    ],
    drug_therapy: [
      "drug therapy",
      "systemic therapy",
      "molecular targeted therapy",
      "treatment outcome",
      "overall survival",
      "adverse events",
    ],
    surgery: [
      "surgery",
      "hepatectomy",
      "liver resection",
      "resection",
      "transplantation",
      "locoregional therapy",
    ],
  },
  knownMismatchTerms: [
    "colorectal cancer",
    "colorectal neoplasm",
    "colon cancer",
    "rectal cancer",
    "breast cancer",
    "lung cancer",
    "prostate cancer",
    "neuroendocrine tumor",
    "neuroendocrine tumour",
    "liver metastases",
    "liver metastasis",
  ],
};

export function getEvidenceProfile(cancerType: string): EvidenceProfile {
  const normalized = normalizeKey(cancerType);

  if (
    normalized.includes("hepatocellular") ||
    normalized.includes("liver_cancer") ||
    normalized.includes("liver cancer") ||
    normalized === "hcc" ||
    cancerType.includes("간암") ||
    cancerType.includes("간세포암")
  ) {
    return HCC_PROFILE;
  }

  const readableCondition = cancerType.replace(/_/g, " ").trim() || "cancer";
  return {
    canonicalCondition: readableCondition,
    conditionAliases: uniqueTerms([readableCondition, cancerType]),
    broaderConditionTerms: ["cancer", "neoplasm", "tumor", "tumour"],
    stageTerms: ["advanced", "metastatic", "unresectable", "refractory"],
    treatmentAliases: {},
    categoryTerms: DEFAULT_CATEGORY_TERMS,
    knownMismatchTerms: [],
  };
}

export function getTreatmentAliases(
  profile: EvidenceProfile,
  drugName: string | undefined,
): string[] {
  if (!drugName?.trim()) {
    return [];
  }

  const normalizedDrug = normalizeKey(drugName);
  return uniqueTerms([
    drugName,
    normalizedDrug,
    ...(profile.treatmentAliases[normalizedDrug] ?? []),
  ]);
}

export function uniqueTerms(terms: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const term of terms) {
    const trimmed = term?.trim();
    if (!trimmed) {
      continue;
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(trimmed);
  }

  return result;
}

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, "_");
}
