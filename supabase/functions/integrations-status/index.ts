import { corsHeaders, jsonResponse } from "../_shared/http.ts";

const requiredSecrets = [
  {
    apiName: "Public Data Portal",
    envName: "PUBLIC_DATA_SERVICE_KEY",
    required: true,
    usedFor: [
      "NCC liver diagnosis statistics",
      "HIRA drug ingredient/effect lookup",
      "HIRA drug usage statistics",
      "HIRA disease statistics",
    ],
  },
  {
    apiName: "Gemini API",
    envName: "GEMINI_API_KEY",
    required: true,
    usedFor: [
      "Patient text structuring",
      "Evidence report generation",
      "ClinicalTrials.gov candidate Korean summaries",
    ],
  },
  {
    apiName: "openFDA Drug Event",
    envName: "OPENFDA_API_KEY",
    required: false,
    usedFor: ["Adverse-event signal lookup"],
  },
  {
    apiName: "PubMed / NCBI E-utilities",
    envName: "NCBI_API_KEY",
    required: false,
    usedFor: ["Biomedical literature search"],
  },
];

Deno.serve((request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const integrations = requiredSecrets.map((item) => {
    const configured = Boolean(Deno.env.get(item.envName));
    return {
      apiName: item.apiName,
      envName: item.envName,
      required: item.required,
      ready: item.required ? configured : true,
      configured,
      status: configured ? "configured" : item.required ? "missing_secret" : "optional_missing",
      usedFor: item.usedFor,
    };
  });

  return jsonResponse({
    ok: true,
    data: {
      projectId: Deno.env.get("SUPABASE_PROJECT_ID") ?? "vxayqavhrjjkdfalukft",
      checkedAt: new Date().toISOString(),
      integrations,
    },
    meta: {
      generatedAt: new Date().toISOString(),
    },
    errors: [],
  });
});
