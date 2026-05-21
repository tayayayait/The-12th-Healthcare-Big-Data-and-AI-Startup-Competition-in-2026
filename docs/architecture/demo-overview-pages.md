# Demo Overview Pages

## Purpose

Phase 9 removes placeholder states from the top-level cohort, drug evidence, and
trial navigation pages. These pages summarize the existing demo analysis bundle
without starting new external API calls.

## Data Flow

1. Each route calls `loadDemoOverview()`.
2. The loader builds stable sample analyses from `SAMPLE_PATIENTS`.
3. `overviewModel.ts` derives route-ready summaries:
   - cohort counts by stage, status, and evidence source
   - drug rows with RxNorm, HIRA ingredient, and openFDA fields
   - trial rows flattened and sorted by match score
4. Patient-specific links still route to the detailed dashboard and report
   screens.

## Boundary

The overview pages are demo summaries. They do not replace the patient-level
stored analysis flow and do not claim clinical prediction. openFDA values remain
spontaneous report signals only. Clinical trial rows are candidates that require
source-site verification.
