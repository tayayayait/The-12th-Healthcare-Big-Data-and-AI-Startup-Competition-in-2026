import { getVisiblePatientGuidePapers } from "./literature/literatureVisibility.ts";

const papers = [
  {
    pmid: "direct",
    title: "Direct",
    applicabilityLevel: "direct",
    selectedForPatientGuide: true,
    tldr: "Direct summary",
    keyFindings: [],
  },
  {
    pmid: "excluded",
    title: "Excluded",
    applicabilityLevel: "excluded",
    selectedForPatientGuide: false,
    tldr: "Excluded summary",
    keyFindings: [],
  },
  {
    pmid: "background",
    title: "Background",
    applicabilityLevel: "background",
    selectedForPatientGuide: false,
    tldr: "Background summary",
    keyFindings: [],
  },
  {
    pmid: "not-selected",
    title: "Not selected",
    applicabilityLevel: "indirect",
    selectedForPatientGuide: false,
    tldr: "Indirect summary",
    keyFindings: [],
  },
  {
    pmid: "uninterpreted",
    title: "Uninterpreted PubMed metadata",
    keyFindings: [],
  },
  {
    pmid: "legacy-interpreted",
    title: "Legacy interpreted",
    tldr: "Legacy summary without explicit applicability level",
    keyFindings: [],
  },
];

const visiblePmids = getVisiblePatientGuidePapers(papers as any).map((paper) => paper.pmid);

for (const expected of ["direct", "legacy-interpreted"]) {
  if (!visiblePmids.includes(expected)) {
    throw new Error(`${expected} should remain visible in patient guide literature.`);
  }
}

for (const hidden of ["excluded", "background", "not-selected", "uninterpreted"]) {
  if (visiblePmids.includes(hidden)) {
    throw new Error(`${hidden} should be hidden from default patient guide literature.`);
  }
}
