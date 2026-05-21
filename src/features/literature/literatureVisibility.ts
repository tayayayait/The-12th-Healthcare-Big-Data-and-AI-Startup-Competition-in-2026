import type { LiteraturePaper } from "./literatureSchemas.ts";

export function getVisiblePatientGuidePapers(papers: LiteraturePaper[]): LiteraturePaper[] {
  return papers.filter(isPatientGuidePaperVisible);
}

export function isPatientGuidePaperVisible(paper: LiteraturePaper): boolean {
  if (paper.selectedForPatientGuide === false) {
    return false;
  }

  if (paper.applicabilityLevel === "excluded" || paper.applicabilityLevel === "background") {
    return false;
  }

  if (paper.applicabilityLevel === "direct" || paper.applicabilityLevel === "indirect") {
    return true;
  }

  return hasPatientGuideInterpretation(paper);
}

function hasPatientGuideInterpretation(paper: LiteraturePaper): boolean {
  return Boolean(
    paper.translatedTitle ||
      paper.tldr ||
      paper.summary ||
      paper.applicability ||
      paper.keyFindings.length > 0,
  );
}

