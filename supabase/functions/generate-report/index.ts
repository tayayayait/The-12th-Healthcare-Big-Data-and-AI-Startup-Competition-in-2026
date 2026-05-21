import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders, errorResponse, jsonResponse, readJson, requireEnv } from "../_shared/http.ts";

type EvidenceSource =
  | "NCC"
  | "HIRA"
  | "HIRA_DISEASE"
  | "HIRA_DRUG_INGREDIENT"
  | "HIRA_DRUG_USAGE"
  | "RxNorm"
  | "openFDA"
  | "ClinicalTrials"
  | "NCI"
  | "Gemini";

interface GenerateReportRequest {
  analysisRunId: string;
  reportType?: "clinician_summary";
  tone?: "clinician" | "patient_draft";
  length?: "short" | "standard" | "detailed";
  showSources?: boolean;
}

interface ReportEvidenceRow {
  source: EvidenceSource;
  response_summary_json: Record<string, unknown> | null;
  limitations: string[] | null;
  retrieved_at: string;
}

interface GeneratedReport {
  summary: string[];
  evidenceTable: Array<{
    source: EvidenceSource;
    claim: string;
    limitation: string;
  }>;
  limitations: string[];
  recommendedNextChecks: string[];
  sourceIds: EvidenceSource[];
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const allowedSources = new Set<EvidenceSource>([
  "NCC",
  "HIRA",
  "HIRA_DISEASE",
  "HIRA_DRUG_INGREDIENT",
  "HIRA_DRUG_USAGE",
  "RxNorm",
  "openFDA",
  "ClinicalTrials",
  "NCI",
  "Gemini",
]);
const forbiddenPhrases = [
  "정확한 생존율 예측",
  "부작용 발생을 확정적으로 예측",
  "AI가 치료법을 결정",
  "의료기기 인증 완료",
  "의사 없이 치료 판단 가능",
];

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

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

const sanitizeReport = (value: unknown): GeneratedReport => {
  if (!value || typeof value !== "object") {
    throw new Error("Generated report must be an object.");
  }

  const report = value as Record<string, unknown>;
  const evidenceTable = Array.isArray(report.evidenceTable)
    ? report.evidenceTable.flatMap((row) => {
        if (!row || typeof row !== "object") return [];
        const item = row as Record<string, unknown>;
        if (
          typeof item.source !== "string" ||
          !allowedSources.has(item.source as EvidenceSource) ||
          typeof item.claim !== "string" ||
          typeof item.limitation !== "string"
        ) {
          return [];
        }
        return [
          {
            source: item.source as EvidenceSource,
            claim: item.claim,
            limitation: item.limitation,
          },
        ];
      })
    : [];

  if (
    !isStringArray(report.summary) ||
    !isStringArray(report.limitations) ||
    !isStringArray(report.recommendedNextChecks)
  ) {
    throw new Error("Generated report arrays are invalid.");
  }

  const serialized = JSON.stringify(report);
  const forbiddenPhrase = forbiddenPhrases.find((phrase) => serialized.includes(phrase));
  if (forbiddenPhrase) {
    throw new Error(`Generated report contains a forbidden phrase: ${forbiddenPhrase}`);
  }

  return {
    summary: report.summary,
    evidenceTable,
    limitations: report.limitations,
    recommendedNextChecks: report.recommendedNextChecks,
    sourceIds: [...new Set(evidenceTable.map((row) => row.source))],
  };
};

const buildEvidencePayload = (rows: ReportEvidenceRow[]) =>
  rows.map((row) => ({
    source: row.source,
    retrievedAt: row.retrieved_at,
    usableFields: Object.keys(row.response_summary_json ?? {}).sort(),
    limitations: row.limitations ?? [],
  }));

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return errorResponse("METHOD_NOT_ALLOWED", "Only POST is allowed.", 405);
  }

  try {
    const body = await readJson<GenerateReportRequest>(request);
    if (!body.analysisRunId || !uuidPattern.test(body.analysisRunId)) {
      return errorResponse("INVALID_ANALYSIS_RUN_ID", "analysisRunId must be a UUID.", 422);
    }

    const persistenceClient = getPersistenceClient();
    if (!persistenceClient) {
      return errorResponse(
        "REPORT_PERSISTENCE_UNAVAILABLE",
        "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.",
        500,
      );
    }

    const [{ data: runData, error: runError }, { data: evidenceData, error: evidenceError }] =
      await Promise.all([
        persistenceClient
          .from("analysis_runs")
          .select("id,patient_id,status")
          .eq("id", body.analysisRunId)
          .maybeSingle(),
        persistenceClient
          .from("evidence_items")
          .select("source,response_summary_json,limitations,retrieved_at")
          .eq("analysis_run_id", body.analysisRunId)
          .order("retrieved_at", { ascending: true }),
      ]);

    if (runError) {
      throw runError;
    }
    if (!runData) {
      return errorResponse("ANALYSIS_RUN_NOT_FOUND", "Analysis run was not found.", 404);
    }
    if (evidenceError) {
      throw evidenceError;
    }

    const evidenceRows = (evidenceData ?? []).filter((row): row is ReportEvidenceRow =>
      allowedSources.has(row.source as EvidenceSource),
    );
    if (evidenceRows.length === 0) {
      return errorResponse("REPORT_EVIDENCE_EMPTY", "No usable evidence exists for this run.", 422);
    }

    const { data: patientData, error: patientError } = await persistenceClient
      .from("patients")
      .select("display_name,age,sex,cancer_type,stage,source_text")
      .eq("id", runData.patient_id)
      .single();
    if (patientError) {
      throw patientError;
    }

    const apiKey = requireEnv("GEMINI_API_KEY");
    const evidence = buildEvidencePayload(evidenceRows);
    const prompt = [
      "Use only the supplied evidence metadata to write a Korean clinician-review report.",
      "Do not make diagnosis, prescription, treatment-change, causality, or survival claims.",
      "Every evidenceTable row must cite one supplied source id.",
      "If evidence is insufficient, state '확실한 정보 없음'.",
      `Tone: ${body.tone ?? "clinician"}`,
      `Length: ${body.length ?? "standard"}`,
      `Show sources: ${body.showSources ?? true}`,
      `Patient profile: ${JSON.stringify(patientData)}`,
      `Evidence: ${JSON.stringify(evidence)}`,
    ].join("\n");

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                summary: { type: "ARRAY", items: { type: "STRING" } },
                evidenceTable: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      source: { type: "STRING" },
                      claim: { type: "STRING" },
                      limitation: { type: "STRING" },
                    },
                    required: ["source", "claim", "limitation"],
                  },
                },
                limitations: { type: "ARRAY", items: { type: "STRING" } },
                recommendedNextChecks: { type: "ARRAY", items: { type: "STRING" } },
              },
              required: ["summary", "evidenceTable", "limitations", "recommendedNextChecks"],
            },
          },
        }),
      },
    );

    if (!response.ok) {
      return errorResponse("GEMINI_API_ERROR", await response.text(), 502);
    }

    const payload = await response.json();
    const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const report = sanitizeReport(JSON.parse(text));

    const { error: persistError } = await persistenceClient.from("reports").insert({
      analysis_run_id: body.analysisRunId,
      report_type: body.reportType ?? "clinician_summary",
      content_json: report,
    });
    if (persistError) {
      throw persistError;
    }

    return jsonResponse({
      ok: true,
      data: report,
      meta: { generatedAt: new Date().toISOString(), persisted: true },
      errors: [],
    });
  } catch (error) {
    return errorResponse(
      "GENERATE_REPORT_ERROR",
      error instanceof Error ? error.message : "Unknown generate-report error",
      500,
    );
  }
});
