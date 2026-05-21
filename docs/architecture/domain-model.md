# OncoGuide AI Domain Schema Boundary

## Purpose

Phase 1 separates request parsing and domain types from route components. External inputs must be parsed at the boundary with Zod before they are sent to Supabase Edge Functions or used by feature code.

## Modules

- `src/features/patients/patientSchemas.ts`
  - Patient input form parsing
  - Gemini structure-patient payload parsing
  - Structured patient result parsing
  - Cancer type normalization to `hepatocellular_carcinoma`

- `src/features/analysis/analysisSchemas.ts`
  - Analysis feature flag defaults
  - Analyze-patient request parsing
  - API call log and analysis response shape

- `src/features/evidence/evidenceSchemas.ts`
  - Evidence source names
  - Evidence item summaries
  - openFDA adverse-event summaries
  - ClinicalTrials.gov trial candidate shape

- `src/features/reports/reportSchemas.ts`
  - Report generation request parsing
  - Generated report JSON shape
  - Product-forbidden phrase rejection

## Rules

- Use `z.input<typeof schema>` for caller-facing request parameters.
- Use `z.output<typeof schema>` after parsing.
- Keep raw validation at system boundaries. Feature code should receive parsed values.
- Store uncertain values as `확실한 정보 없음`.
- Do not use Gemini-only text as medical evidence unless the source field links to a concrete evidence item.
