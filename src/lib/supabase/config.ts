export const SUPABASE_PROJECT_ID = "vxayqavhrjjkdfalukft";

const viteEnv = import.meta.env;

export const supabaseUrl =
  viteEnv?.VITE_SUPABASE_URL?.replace(/\/$/, "") ?? "https://vxayqavhrjjkdfalukft.supabase.co";

export const supabaseAnonKey = viteEnv?.VITE_SUPABASE_ANON_KEY ?? "";

export const supabaseRestUrl = `${supabaseUrl}/rest/v1`;
export const supabaseFunctionsUrl = `${supabaseUrl}/functions/v1`;

export function isSupabaseConfigured() {
  return Boolean(supabaseUrl && supabaseAnonKey);
}
