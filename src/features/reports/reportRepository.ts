import { supabase } from "../../lib/supabase/client.ts";
import { isSupabaseConfigured } from "../../lib/supabase/config.ts";
import { parseGeneratedReport, type GeneratedReport } from "./reportSchemas.ts";

interface StoredReportRow {
  content_json: unknown;
}

export const getLatestGeneratedReport = async (
  analysisRunId: string,
): Promise<GeneratedReport | null> => {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const { data, error } = await supabase
    .from("reports")
    .select("content_json")
    .eq("analysis_run_id", analysisRunId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return parseGeneratedReport((data as StoredReportRow).content_json);
};
