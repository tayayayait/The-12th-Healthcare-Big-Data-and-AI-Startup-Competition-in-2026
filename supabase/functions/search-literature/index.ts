import { corsHeaders, errorResponse, jsonResponse, readJson } from "../_shared/http.ts";
import { orchestrateLiteratureSearch } from "../_shared/analysis/literatureOrchestrator.ts";
import {
  parseLiteratureSearchRequest,
  type LiteratureSearchResponse,
} from "../_shared/analysis/literatureSchemas.ts";

Deno.serve(async (request) => {
  // CORS 처리
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return errorResponse("METHOD_NOT_ALLOWED", "Only POST is allowed.", 405);
  }

  try {
    const body = await readJson(request);
    const parsedRequest = parseLiteratureSearchRequest(body);

    const env = {
      ncbiApiKey: Deno.env.get("NCBI_API_KEY"),
      geminiApiKey: Deno.env.get("GEMINI_API_KEY"),
    };

    const { results, errors } = await orchestrateLiteratureSearch(parsedRequest, env);

    const response: LiteratureSearchResponse = {
      patientId: parsedRequest.patientId,
      status: errors.length > 0 ? (results.length > 0 ? "partial_success" : "failed") : "success",
      results,
      disclaimer: "본 정보는 참고용이며, 의료 전문가의 판단을 대체하지 않습니다. 모든 치료 결정은 담당 의료진과 상의하세요.",
      searchedAt: new Date().toISOString(),
      errors,
    };

    return jsonResponse(response);
  } catch (error) {
    console.error("Literature search error:", error);
    return errorResponse(
      "SEARCH_LITERATURE_ERROR",
      error instanceof Error ? error.message : "Unknown error during literature search",
      500
    );
  }
});
