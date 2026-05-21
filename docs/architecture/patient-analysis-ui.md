# Patient Analysis UI Data Flow

## Purpose

The patient detail area renders the latest available analysis through one shared
frontend boundary: `src/features/analysis/analysisResultRepository.ts`.

## Flow

1. `/patients/:patientId` loads the patient summary.
2. The route loader calls `getPatientAnalysis(patient)`.
3. Sample patients receive a stable demo analysis bundle.
4. Supabase patients load the latest `analysis_runs` row plus related
   `evidence_items`, `adverse_event_signals`, `trial_candidates`, and
   `api_call_logs`.
5. Nested screens consume the same loader result:
   - dashboard: high-level cards, adverse-event chart, trial preview
   - report: generated report handoff based on the stored evidence bundle

## New Analysis Trigger

`/patients/new` now calls `analyze-patient` after creating an authenticated
Supabase patient draft. The function receives the database UUID, not the display
ID, so the Edge Function can persist the analysis.

Demo sessions still navigate to sample data when no authenticated Supabase user
exists.

## Empty and Partial States

- `not_started`: no stored analysis exists yet.
- `partial_success`: at least one enabled source failed or was skipped.
- `failed`: no enabled source produced usable data.

The dashboard shows a warning banner for partial or failed runs and explicit
empty states when no stored data is available.

## Adverse Event Display

openFDA source records remain stored as source terms, but the dashboard renders
common adverse reaction names in Korean for the chart labels. Known FAERS terms
such as fatigue, nausea, malignant neoplasm progression, palmar-plantar
erythrodysaesthesia syndrome, and stomatitis are localized in the UI layer.
Unmapped source terms remain unchanged so the screen does not invent unsupported
translations.

## Clinical Trial Display

ClinicalTrials.gov source records are English-first. The patient dashboard keeps
the NCT ID and original English title for source verification, but renders the
patient-facing card in Korean first:

- recruitment status, phase, country, common HCC condition terms, and supported
  oncology drug names are localized in the UI layer;
- the match score is labeled as a candidate priority score, not eligibility;
- when Gemini summary fields are available, the card shows an AI link summary
  that explains the ClinicalTrials.gov record in Korean;
- when posted results are available, the card shows a separate Korean result
  summary explaining what treatment was studied and what happened;
- the card explicitly states that the candidate is not confirmed participation
  availability and must be checked against the source record.

This avoids changing source data while reducing the reading burden for Korean
users without medical or English terminology knowledge.

## Literature Guidance Display

PubMed source records are stored and linked as source material, but the patient
dashboard prioritizes Korean AI interpretation when `search-literature` returns
it:

- category cards lead with a Korean treatment and management direction generated
  from the retrieved PubMed abstracts;
- action bullets focus on what the patient or caregiver should confirm during the
  next clinical visit;
- paper rows show a Korean translated title first and preserve the original title
  underneath for source verification;
- each paper can show Korean AI interpretation, key findings, and what the paper
  means for the current patient;
- delayed-AI fallback placeholders and raw internal applicability labels such as
  `direct` or `indirect` are not shown as if they were patient guidance;
- if the AI interpretation times out, the UI falls back to PubMed metadata and
  abstracts rather than blocking the page.

For Supabase-backed patients, the UI keeps the route/display patient ID
(`PT-0000` style) separate from the persisted `patients.id` UUID. Literature
cache reads and writes use `PatientSummary.databaseId`; the display ID is sent
only to the Edge Function payload and shown in the UI. This prevents PostgREST
UUID filters from receiving display IDs such as `PT-8429`.

## Report Handoff

The report page now consumes the same stored analysis bundle and hands persisted
analysis runs to the `generate-report` flow. See
[Report Generation](report-generation.md) for the structured report contract and
Gemini boundary.
