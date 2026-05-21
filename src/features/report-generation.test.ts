import { buildSamplePatientAnalysis } from "./analysis/analysisResultModel.ts";
import {
  buildFallbackGeneratedReport,
  buildReportEvidencePayload,
  renderGeneratedReportMarkdown,
} from "./reports/reportModel.ts";
import { getPatient } from "../lib/sample-patients.ts";

const patient = getPatient("PT-0001");
if (!patient) {
  throw new Error("sample patient PT-0001 must exist for report tests.");
}

const analysis = buildSamplePatientAnalysis(patient.id);
const evidencePayload = buildReportEvidencePayload(analysis.evidenceItems);

if (evidencePayload.length !== analysis.evidenceItems.length) {
  throw new Error("report evidence payload should preserve every available evidence item.");
}
if ("responseSummaryJson" in evidencePayload[0]!) {
  throw new Error("report evidence payload must not expose raw response summaries to Gemini.");
}
if (!evidencePayload[0]?.usableFields.includes("items")) {
  throw new Error("report evidence payload should expose usable response field names.");
}

const report = buildFallbackGeneratedReport({
  patient: { ...patient, dataSource: "sample" },
  analysis,
});

if (!report.sourceIds.includes("RxNorm") || !report.sourceIds.includes("openFDA")) {
  throw new Error("fallback reports should track every cited source id.");
}
if (report.evidenceTable.some((row) => !report.sourceIds.includes(row.source))) {
  throw new Error("fallback report rows must only cite sources present in sourceIds.");
}

const markdown = renderGeneratedReportMarkdown({
  patient: { ...patient, dataSource: "sample" },
  report,
  showSources: true,
});

if (!markdown.includes("[RxNorm]")) {
  throw new Error("rendered reports should include source labels when source display is enabled.");
}
if (!markdown.includes("## 7. 데이터 출처")) {
  throw new Error("rendered reports should include a data-source section.");
}
if (!markdown.includes("진단, 처방, 치료 변경")) {
  throw new Error("rendered reports must always include the safety notice.");
}
