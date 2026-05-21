import {
  getPaperDisplayTitle,
  getPaperGuideInterpretation,
} from "./literature/literatureDisplay.ts";

const fallbackPaper = {
  title: "Cabozantinib plus atezolizumab versus sorafenib for advanced hepatocellular carcinoma",
  translatedTitle: "",
  tldr: "Gemini 해석이 지연되어 PubMed 후보 논문 정보만 표시합니다.",
  summary: "Gemini 해석이 지연되어 PubMed 후보 논문 정보만 표시합니다.",
  applicability:
    "아래 논문은 PubMed 검색과 코드 기반 적합도 선별로 고른 후보입니다. 환자에게 직접 적용 가능한 결론으로 확정하지 말고 담당 의료진과 함께 원문과 초록을 확인하세요.",
  keyFindings: [],
  evidenceLevel: "rct",
} as any;

if (getPaperDisplayTitle(fallbackPaper) !== fallbackPaper.title) {
  throw new Error("Fallback PubMed candidates should show the source title, not the delayed-AI placeholder.");
}

const fallbackInterpretation = getPaperGuideInterpretation(fallbackPaper);
if (fallbackInterpretation.hasInterpretation) {
  throw new Error("Repeated delayed-AI fallback text should not be treated as paper-level interpretation.");
}

const rawApplicabilityPaper = {
  title: "Regorafenib after sorafenib in hepatocellular carcinoma",
  translatedTitle: "간세포암에서 소라페닙 이후 레고라페닙 치료",
  tldr: "레고라페닙은 진행성 간암의 후속 치료 근거를 제공합니다.",
  summary: "",
  applicability: "direct",
  applicabilityLevel: "direct",
  keyFindings: [],
  evidenceLevel: "rct",
} as any;

const rawInterpretation = getPaperGuideInterpretation(rawApplicabilityPaper);
if (rawInterpretation.applicability === "direct") {
  throw new Error("Internal applicability levels must not be displayed as patient-facing copy.");
}
if (!rawInterpretation.applicability?.includes("직접 관련")) {
  throw new Error("Raw direct applicability should be converted to Korean patient-facing guidance.");
}

const interpretedPaper = {
  title: "Nutrition as Therapy in Liver Disease",
  translatedTitle: "간질환에서의 치료로서의 영양",
  tldr: "간질환 환자에게 영양 치료가 중요합니다.",
  summary: "",
  applicability: "간암의 기저 간질환 관리에 간접적으로 적용 가능한 근거입니다.",
  applicabilityLevel: "indirect",
  keyFindings: ["영양불량과 근감소증 예방이 중요합니다."],
  evidenceLevel: "meta_analysis",
} as any;

const interpreted = getPaperGuideInterpretation(interpretedPaper);
if (!interpreted.hasInterpretation || interpreted.summary !== interpretedPaper.tldr) {
  throw new Error("Gemini paper guidance should remain visible as AI interpretation.");
}
