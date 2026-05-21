# Report Generation

## Purpose

Phase 6 converts the report screen from a static text template into a
stored-evidence-driven workflow. The report surface now renders structured
report data and can ask the `generate-report` Edge Function to create a Gemini
report for persisted analysis runs.

## Flow

1. `/patients/:patientId/report` reuses the patient detail loader data.
2. `buildFallbackGeneratedReport()` creates an immediate local report from the
   latest available evidence bundle.
3. When a persisted Supabase analysis run exists, the user can call
   `generate-report`.
4. The Edge Function reloads the stored analysis evidence by `analysisRunId`,
   reduces it to `source`, `retrievedAt`, `usableFields`, and `limitations`,
   then sends only that reduced payload to Gemini.
5. The function validates the generated JSON, derives `sourceIds` from cited
   evidence rows, persists the report in `reports`, and returns the structured
   report.
6. On later visits, the report page restores the newest stored report for the
   same `analysisRunId`.
7. The frontend renders the structured report as Markdown and keeps the safety
   notice fixed in the final section.
8. The PDF export action opens a printable report document in a new browser
   window and starts the browser print dialog. The user saves the document as
   PDF from that dialog.

## Safety Rules

- Gemini never receives raw API response summaries.
- Every generated evidence row must cite a supplied source id.
- Forbidden product claims are rejected before persistence.
- The safety notice cannot be disabled in the UI.
- Sample patients and analyses without a persisted run use the local
  evidence-based fallback instead of pretending that Gemini persistence exists.
- PubMed literature candidates are filtered and scored before AI interpretation.
  The code layer removes clearly unsuitable records and limits the candidate set;
  Gemini explains applicability but must not be treated as the original search
  authority.
- Gemini must not be treated as the original search authority.
- Literature report rendering hides papers marked `excluded`, `background`, or
  explicitly not selected for the patient guide. Legacy interpreted papers remain
  visible, but uninterpreted PubMed metadata is not shown as patient guidance.
- If Gemini literature interpretation times out for a category, the Edge
  Function marks only the top locally ranked PubMed candidates as indirect
  fallback records and states that AI interpretation was delayed.

## Export Boundary

PDF export is browser-print based. The app does not bundle a server-side PDF
renderer or a client PDF generation library. The printable document escapes the
rendered Markdown before injecting it into the print window and uses the patient
id plus export date for the document title.
