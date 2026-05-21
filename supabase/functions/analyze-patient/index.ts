import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  runPatientAnalysis,
  type PatientAnalysisRequest,
  type PatientAnalysisResult,
} from "../_shared/analysis/analysisOrchestrator.ts";
import { corsHeaders, errorResponse, jsonResponse, readJson } from "../_shared/http.ts";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const getPersistenceClient = () => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
};

const throwIfSupabaseError = (error: { message?: string } | null | undefined, context: string) => {
  if (error) {
    throw new Error(`${context}: ${error.message ?? "Unknown Supabase error"}`);
  }
};

const createAnalysisRun = async (
  client: ReturnType<typeof createClient>,
  patientId: string,
): Promise<string> => {
  const { data, error } = await client
    .from("analysis_runs")
    .insert({ patient_id: patientId, status: "running" })
    .select("id")
    .single();

  throwIfSupabaseError(error, "create analysis run");
  if (!data?.id) {
    throw new Error("create analysis run: missing analysis run id");
  }
  return data.id;
};

const persistAnalysisResult = async (
  client: ReturnType<typeof createClient>,
  result: PatientAnalysisResult,
): Promise<void> => {
  const evidenceRows = result.evidenceItems.map((item) => ({
    analysis_run_id: result.analysisRunId,
    source: item.source,
    source_url: item.sourceUrl,
    query_json: item.queryJson,
    response_summary_json: item.responseSummaryJson,
    limitations: item.limitations,
    retrieved_at: item.retrievedAt,
  }));

  const apiLogRows = result.apiStatuses.map((item) => ({
    analysis_run_id: result.analysisRunId,
    api_name: item.apiName,
    status: item.status,
    http_status: item.httpStatus,
    duration_ms: item.durationMs,
    result_code: item.resultCode ?? null,
    error_message: item.errorMessage ?? null,
  }));

  const trialRows = result.trialCandidates.map((trial) => ({
    analysis_run_id: result.analysisRunId,
    nct_id: trial.nctId,
    title: trial.title,
    status: trial.status,
    phases: trial.phases,
    conditions: trial.conditions,
    interventions: trial.interventions,
    locations_json: trial.locations,
    match_score: trial.matchScore,
    summary_ko: trial.summaryKo ?? null,
    recommendation_rationale: trial.recommendationRationale ?? null,
    result_summary_ko: trial.resultSummaryKo ?? null,
    result_detail_ko: trial.resultDetailKo ?? null,
  }));

  const insertions = [];
  if (evidenceRows.length > 0) {
    insertions.push(client.from("evidence_items").insert(evidenceRows));
  }
  if (apiLogRows.length > 0) {
    insertions.push(client.from("api_call_logs").insert(apiLogRows));
  }
  if (trialRows.length > 0) {
    insertions.push(client.from("trial_candidates").insert(trialRows));
  }
  if (result.adverseEventSignal) {
    insertions.push(
      client.from("adverse_event_signals").insert({
        analysis_run_id: result.analysisRunId,
        drug_name: result.adverseEventSignal.drugName,
        total_reports: result.adverseEventSignal.totalReports,
        serious_report_count: result.adverseEventSignal.seriousReportCount,
        top_reactions_json: result.adverseEventSignal.topReactions,
      }),
    );
  }

  const insertionResults = await Promise.all(insertions);
  insertionResults.forEach(({ error }, index) =>
    throwIfSupabaseError(error, `persist analysis result ${index + 1}`),
  );

  if (result.rxnorm.rxcuis[0] || result.hiraDrugIngredients[0]) {
    const primaryIngredient = result.hiraDrugIngredients[0];
    const { error } = await client
      .from("patient_drugs")
      .update({
        normalized_name: result.normalizedDrugName,
        rxcui: result.rxnorm.rxcuis[0] ?? null,
        gnl_nm_cd: primaryIngredient?.gnlNmCd ?? null,
        gnl_nm: primaryIngredient?.gnlNm ?? null,
        meft_div_no: primaryIngredient?.meftDivNo ?? null,
      })
      .eq("patient_id", result.patientId);

    throwIfSupabaseError(error, "update patient drug normalization");
  }

  const { error } = await client
    .from("analysis_runs")
    .update({
      status: result.status,
      finished_at: new Date().toISOString(),
      error_code: result.status === "failed" ? "ALL_EXTERNAL_APIS_FAILED" : null,
      error_message: result.status === "failed" ? "All enabled external APIs failed." : null,
    })
    .eq("id", result.analysisRunId);

  throwIfSupabaseError(error, "finish analysis run");
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return errorResponse("METHOD_NOT_ALLOWED", "Only POST is allowed.", 405);
  }

  try {
    const body = await readJson<PatientAnalysisRequest>(request);
    if (!body.patientId) {
      return errorResponse("INVALID_PATIENT_ID", "patientId is required.", 422);
    }

    const persistenceClient = getPersistenceClient();
    let analysisRunId: string | undefined;
    let persistenceError: string | null = null;
    const canPersist = Boolean(persistenceClient && uuidPattern.test(body.patientId));

    if (canPersist && persistenceClient) {
      try {
        analysisRunId = await createAnalysisRun(persistenceClient, body.patientId);
      } catch (error) {
        persistenceError = error instanceof Error ? error.message : "Unknown persistence error";
      }
    }

    const result = await runPatientAnalysis(body, {
      analysisRunId,
      env: {
        PUBLIC_DATA_SERVICE_KEY: Deno.env.get("PUBLIC_DATA_SERVICE_KEY") ?? undefined,
        OPENFDA_API_KEY: Deno.env.get("OPENFDA_API_KEY") ?? undefined,
        geminiApiKey: Deno.env.get("GEMINI_API_KEY") ?? undefined,
      },
    });

    let persisted = false;
    if (canPersist && persistenceClient && analysisRunId) {
      try {
        await persistAnalysisResult(persistenceClient, result);
        persisted = true;
      } catch (error) {
        persistenceError = error instanceof Error ? error.message : "Unknown persistence error";
      }
    }

    return jsonResponse({
      ok: result.status !== "failed",
      data: {
        ...result,
        persisted,
      },
      meta: { generatedAt: new Date().toISOString() },
      errors: persistenceError
        ? [
            {
              code: "ANALYSIS_PERSISTENCE_ERROR",
              message: persistenceError,
              source: "Supabase",
            },
          ]
        : [],
    });
  } catch (error) {
    return errorResponse(
      "ANALYZE_PATIENT_ERROR",
      error instanceof Error ? error.message : "Unknown analyze-patient error",
      500,
    );
  }
});
