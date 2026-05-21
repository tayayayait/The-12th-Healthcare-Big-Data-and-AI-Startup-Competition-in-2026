import type { PatientSummary } from "../patients/patientRepository.ts";

export interface ReportExportMetadata {
  fileStem: string;
  documentTitle: string;
  generatedAtLabel: string;
}

interface BuildReportExportMetadataOptions {
  patient: PatientSummary;
  generatedAt?: Date;
}

interface BuildPrintableReportHtmlOptions {
  metadata: ReportExportMetadata;
  markdown: string;
}

interface OpenPrintableReportWindowOptions extends BuildPrintableReportHtmlOptions {
  openWindow?: Window["open"];
}

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const safeFilePart = (value: string) => value.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/-+/g, "-");

export const buildReportExportMetadata = ({
  patient,
  generatedAt = new Date(),
}: BuildReportExportMetadataOptions): ReportExportMetadata => {
  const datePart = generatedAt.toISOString().slice(0, 10);
  const patientPart = safeFilePart(patient.id);

  return {
    fileStem: `oncoguide-report-${patientPart}-${datePart}`,
    documentTitle: `OncoGuide AI Report ${patient.id} ${datePart}`,
    generatedAtLabel: new Intl.DateTimeFormat("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(generatedAt),
  };
};

export const buildPrintableReportHtml = ({
  metadata,
  markdown,
}: BuildPrintableReportHtmlOptions): string => `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(metadata.fileStem)}.pdf</title>
    <style>
      @page { size: A4; margin: 18mm; }
      body {
        color: #16202a;
        font-family: "Noto Sans KR", "Apple SD Gothic Neo", Arial, sans-serif;
        font-size: 12px;
        line-height: 1.55;
      }
      header {
        border-bottom: 1px solid #d9e2ec;
        margin-bottom: 18px;
        padding-bottom: 10px;
      }
      h1 {
        font-size: 20px;
        margin: 0 0 4px;
      }
      .meta {
        color: #475569;
        font-size: 11px;
      }
      pre {
        font-family: inherit;
        white-space: pre-wrap;
      }
    </style>
  </head>
  <body>
    <header>
      <h1>${escapeHtml(metadata.documentTitle)}</h1>
      <div class="meta">Generated at ${escapeHtml(metadata.generatedAtLabel)}</div>
    </header>
    <pre>${escapeHtml(markdown)}</pre>
    <script>
      window.addEventListener("load", () => {
        window.focus();
        window.print();
      });
    </script>
  </body>
</html>`;

export const openPrintableReportWindow = ({
  metadata,
  markdown,
  openWindow = window.open.bind(window),
}: OpenPrintableReportWindowOptions): boolean => {
  const printWindow = openWindow("", "_blank", "noopener,noreferrer");
  if (!printWindow) {
    return false;
  }

  printWindow.document.open();
  printWindow.document.write(buildPrintableReportHtml({ metadata, markdown }));
  printWindow.document.close();
  return true;
};
