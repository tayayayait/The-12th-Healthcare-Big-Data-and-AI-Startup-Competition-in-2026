# Supabase Data Connection

## Phase 2 Scope

The frontend now uses `src/features/patients/patientRepository.ts` as the patient data boundary.

Behavior:

- Authenticated Supabase users:
  - Patient list is loaded from `patients`.
  - Patient drugs are loaded from `patient_drugs`.
  - Latest analysis status is loaded from `analysis_runs`.
  - New patient draft creation inserts into `patients` and `patient_drugs`.
  - `PatientSummary.id` is the user-facing `display_name` when present.
    Database joins, updates, analysis runs, and literature-result caching must
    use `PatientSummary.databaseId`, which maps to the UUID primary key in
    `patients.id`.

- Unauthenticated demo sessions:
  - Reads and writes fall back to `SAMPLE_PATIENTS`.
  - The UI shows a warning message when Supabase is unavailable, unauthenticated, or empty.

## Security Constraint

The current database schema requires `patients.user_id` to reference `auth.users(id)`, and RLS policies require `user_id = auth.uid()`.

Implication:

- Direct browser writes are valid only when a Supabase user session exists.
- Demo writes without authentication are intentionally not forced through the database.
- Service role keys remain server-only and are not used in browser code.

## Follow-Up

Phase 3 and Phase 4 can add authenticated Edge Functions for heavier analysis writes. Those functions must:

- Validate the caller or use a controlled demo user strategy.
- Keep service role keys in Supabase Function secrets only.
- Never expose public-data, Gemini, openFDA, or service role secrets through `VITE_` variables.
