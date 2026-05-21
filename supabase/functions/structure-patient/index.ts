import { corsHeaders, errorResponse, jsonResponse, readJson, requireEnv } from "../_shared/http.ts";

interface StructurePatientRequest {
  sourceText: string;
  manual?: {
    age?: number | null;
    sex?: "M" | "F" | "unknown";
    cancerType?: string;
    stage?: string;
    treatmentDrugs?: string[];
  };
}

const schema = {
  type: "OBJECT",
  properties: {
    age: { type: "NUMBER", nullable: true },
    sex: { type: "STRING", enum: ["M", "F", "unknown"] },
    cancerType: { type: "STRING" },
    diagnosisCode: { type: "STRING", nullable: true },
    stage: { type: "STRING" },
    treatmentDrugs: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          rawName: { type: "STRING" },
          normalizedName: { type: "STRING", nullable: true },
        },
        required: ["rawName"],
      },
    },
    comorbidities: { type: "ARRAY", items: { type: "STRING" } },
    missingFields: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["sex", "cancerType", "stage", "treatmentDrugs", "comorbidities", "missingFields"],
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return errorResponse("METHOD_NOT_ALLOWED", "POST만 허용됩니다.", 405);
  }

  try {
    const body = await readJson<StructurePatientRequest>(request);
    const sourceText = body.sourceText?.trim();
    if (!sourceText || sourceText.length < 20) {
      return errorResponse("INVALID_SOURCE_TEXT", "sourceText는 20자 이상이어야 합니다.", 422);
    }

    const apiKey = requireEnv("GEMINI_API_KEY");
    const prompt = [
      "You are a medical data structuring assistant for clinicians.",
      "Return only JSON that follows the provided schema.",
      "Do not infer unavailable medical facts. Use '확실한 정보 없음' for uncertain fields.",
      "Normalize hepatocellular carcinoma as hepatocellular_carcinoma and C22 when clear.",
      "",
      "Manual values override extracted values:",
      JSON.stringify(body.manual ?? {}),
      "",
      "Patient text:",
      sourceText,
    ].join("\n");

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: schema,
          },
        }),
      },
    );

    if (!geminiResponse.ok) {
      const message = await geminiResponse.text();
      return errorResponse("GEMINI_API_ERROR", message, 502);
    }

    const payload = await geminiResponse.json();
    const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      return errorResponse("GEMINI_EMPTY_RESPONSE", "Gemini 응답에 JSON 텍스트가 없습니다.", 502);
    }

    const structured = JSON.parse(text);
    const merged = {
      ...structured,
      age: body.manual?.age ?? structured.age ?? null,
      sex: body.manual?.sex ?? structured.sex ?? "unknown",
      cancerType: body.manual?.cancerType ?? structured.cancerType ?? "확실한 정보 없음",
      stage: body.manual?.stage ?? structured.stage ?? "확실한 정보 없음",
      treatmentDrugs: body.manual?.treatmentDrugs?.length
        ? body.manual.treatmentDrugs.map((rawName) => ({ rawName, normalizedName: null }))
        : (structured.treatmentDrugs ?? []),
    };

    return jsonResponse({
      ok: true,
      data: merged,
      meta: { generatedAt: new Date().toISOString() },
      errors: [],
    });
  } catch (error) {
    return errorResponse(
      "STRUCTURE_PATIENT_ERROR",
      error instanceof Error ? error.message : "확실한 정보 없음",
      500,
    );
  }
});
