# Analysis Orchestration

## Purpose

`analyze-patient` runs external evidence collection for a patient analysis. The
Edge Function uses a pure orchestration module so API ordering, mapping, partial
success handling, and evidence summaries can be tested without a live Supabase
runtime.

## Execution Order

The orchestrator runs enabled data sources in this order:

1. RxNorm drug-name normalization
2. HIRA drug ingredient/effect lookup
3. Optional HIRA drug usage claims statistics
4. Optional HIRA disease claims statistics
5. National Cancer Center liver diagnosis aggregate lookup
6. openFDA adverse-event summary and reaction counts
7. ClinicalTrials.gov candidate lookup and match scoring
8. Optional Gemini Korean summary generation for the top ClinicalTrials.gov
   candidates

HIRA and National Cancer Center calls require `PUBLIC_DATA_SERVICE_KEY`. If the
key is absent, those calls are marked `skipped` and the overall analysis becomes
`partial_success` when at least one other enabled source succeeds.

`OPENFDA_API_KEY` is optional. When present, it is passed only from the Edge
Function environment.

`GEMINI_API_KEY` is required for Korean patient-facing summaries. Clinical trial
matching still works without Gemini; in that case trial cards show the localized
source fields and original ClinicalTrials.gov link without AI summary text.

HIRA drug usage is controlled by `enableHiraDrugUsageStats` and defaults to
disabled. When enabled, callers must pass `drugUsageOptions.diagYm`,
`drugUsageOptions.insupTp`, `drugUsageOptions.cpmdPrscTp`, and the
operation-specific dimension code. The default operation is
`getMeftDivSickList1.2`, which can reuse `meftDivNo` from the preceding HIRA
ingredient lookup when that lookup succeeds.

HIRA disease statistics are controlled by `enableHiraDiseaseStats` and default
to disabled. When enabled, callers must pass `diseaseOptions.sickType`,
`diseaseOptions.medTp`, and either `diseaseOptions.searchText` or
`diseaseOptions.sickCd` for name/code lookup. Statistics operations also require
`diseaseOptions.year` and `diseaseOptions.sickCd`.

## Returned Data

The function returns:

- `analysisRunId`
- `status`: `success`, `partial_success`, or `failed`
- `normalizedDrugName`
- `apiStatuses`
- `evidenceItems`
- `adverseEventSignal`
- `trialCandidates`
- mapped RxNorm, HIRA, optional HIRA usage, optional HIRA disease, and National
  Cancer Center summaries

External API raw payloads are not forwarded as-is. `evidenceItems` contain only
source URL, non-secret query parameters, mapped response summaries, limitations,
and retrieval time.

## Persistence

The Edge Function persists results only when all of these are true:

- `SUPABASE_URL` is configured.
- `SUPABASE_SERVICE_ROLE_KEY` is configured.
- `patientId` is a UUID from the `patients` table.

When persistence is available, the function writes:

- `analysis_runs`
- `evidence_items`
- `api_call_logs`
- `adverse_event_signals`
- `trial_candidates`
- normalized `patient_drugs` fields when available

Clinical trial `summary_ko`, `recommendation_rationale`, `result_summary_ko`,
and `result_detail_ko` are persisted with `trial_candidates` when Gemini
summaries are available.

Demo IDs such as `PT-0001` are analyzed without database writes.

## Safety Rules

- Public-data and openFDA keys stay in Edge Function secrets.
- `ServiceKey`, `serviceKey`, and `api_key` are removed from returned query JSON.
- openFDA adverse events are reporting signals only. They must not be presented
  as incidence, causality, or treatment risk estimates.
- National Cancer Center liver data is aggregate distribution data, not
  patient-level prognosis.
- HIRA drug usage data is aggregate reimbursement claims usage data, not
  efficacy, incidence, causality, or safety evidence.
- HIRA disease statistics are aggregate reimbursement claims statistics, not
  prognosis or patient-level risk evidence.
- RxNorm is a drug terminology mapping source and does not guarantee one-to-one
  mapping with HIRA reimbursement ingredient codes.
- Gemini clinical trial summaries and result summaries are explanatory text
  based on mapped ClinicalTrials.gov fields. They do not confirm eligibility,
  benefit, safety, or enrollment availability. Posted results are summarized
  only when ClinicalTrials.gov includes `resultsSection` data.
