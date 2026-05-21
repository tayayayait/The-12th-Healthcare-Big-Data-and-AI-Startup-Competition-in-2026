import { buildPrintableReportHtml, buildReportExportMetadata } from "./reports/reportExport.ts";
import { getPatient } from "../lib/sample-patients.ts";

const patient = getPatient("PT-0001");
if (!patient) {
  throw new Error("sample patient PT-0001 must exist for report export tests.");
}

const metadata = buildReportExportMetadata({
  patient: { ...patient, dataSource: "sample" },
  generatedAt: new Date("2026-05-19T03:04:05.000Z"),
});

if (metadata.fileStem !== "oncoguide-report-PT-0001-2026-05-19") {
  throw new Error("PDF export filename should include patient id and export date.");
}

if (!metadata.documentTitle.includes("PT-0001") || !metadata.documentTitle.includes("2026-05-19")) {
  throw new Error("PDF export document title should identify the patient and export date.");
}

const html = buildPrintableReportHtml({
  metadata,
  markdown: '# Report\n<script>alert("x")</script>\nEvidence & limitations',
});

if (!html.includes("<!doctype html>")) {
  throw new Error("printable PDF export should be a complete HTML document.");
}

if (html.includes("<script>alert")) {
  throw new Error("printable PDF export must escape raw report markdown.");
}

if (!html.includes("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;")) {
  throw new Error("printable PDF export should preserve escaped report text.");
}

if (!html.includes("window.print()")) {
  throw new Error("printable PDF export should trigger the browser print dialog.");
}
