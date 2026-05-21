# API Status Monitoring

## Purpose

Phase 7 makes `/settings/api` reflect real integration readiness and recent API
call behavior. The page combines Edge Function Secret status with persisted
`api_call_logs`.

## Flow

1. The route loader calls `loadApiStatus()`.
2. The repository calls `integrations-status` to check required and optional
   secrets.
3. It reads the latest `api_call_logs` rows from Supabase.
4. `buildApiStatusRows()` groups logs by API and calculates:
   - last call time
   - average duration
   - failure rate
   - last error
   - runtime status
5. The screen renders one row per supported external integration.

## Status Rules

- `정상`: configured or keyless API, no recent failure, failure rate below 5%,
  average response below 3000 ms.
- `지연`: average response time is 3000 ms or higher.
- `실패`: newest call failed or failure rate is 5% or higher.
- `미설정`: required Edge Function Secret is missing.

openFDA keeps working without `OPENFDA_API_KEY`; that key is optional and only
raises quota capacity.
