import { supabase } from "../../lib/supabase/client";
import type {
  LiteratureSearchRequest,
  LiteratureSearchResponse,
  ParsedLiteratureSearchRequest,
} from "./literatureSchemas";
import { literatureSearchRequestSchema } from "./literatureSchemas";

interface LiteratureSearchOptions {
  forceRefresh?: boolean;
  cachePatientId?: string;
}

const SUPABASE_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function resolveCachePatientId(patientId: string, cachePatientId?: string): string | undefined {
  const candidate = cachePatientId ?? patientId;
  return SUPABASE_UUID_PATTERN.test(candidate) ? candidate : undefined;
}

export async function executeLiteratureSearch(
  input: LiteratureSearchRequest,
  options?: LiteratureSearchOptions,
): Promise<LiteratureSearchResponse> {
  const parsed: ParsedLiteratureSearchRequest = literatureSearchRequestSchema.parse(input);
  const cachePatientId = resolveCachePatientId(parsed.patientId, options?.cachePatientId);

  if (!options?.forceRefresh && cachePatientId) {
    const { data: patientData, error: selectError } = await supabase
      .from("patients")
      .select("literature_guide_json")
      .eq("id", cachePatientId)
      .maybeSingle();

    if (!selectError && patientData?.literature_guide_json) {
      return patientData.literature_guide_json as LiteratureSearchResponse;
    }
  }

  const { data, error } = await supabase.functions.invoke<LiteratureSearchResponse>(
    "search-literature",
    {
      body: parsed,
    },
  );

  if (error) {
    throw new Error(`Edge Function error: ${error.message}`);
  }

  if (!data) {
    throw new Error("No data returned from search-literature function");
  }

  if (cachePatientId) {
    await supabase
      .from("patients")
      .update({ literature_guide_json: data as any })
      .eq("id", cachePatientId);
  }

  return data;
}
