import {
  resolveGeminiCandidateLimit,
  resolvePubMedCandidatePoolSize,
} from "../../supabase/functions/_shared/evidence/literatureCandidatePolicy.ts";

if (resolvePubMedCandidatePoolSize(5) < 30) {
  throw new Error("PubMed candidate pool should fetch at least 30 records when the UI displays 5.");
}

if (resolveGeminiCandidateLimit(5) < 8) {
  throw new Error("Gemini reranker should receive enough candidates to choose from when the UI displays 5.");
}

if (resolveGeminiCandidateLimit(5) > 8) {
  throw new Error("Gemini reranker should keep default category batches small enough for Edge Function latency.");
}

if (resolveGeminiCandidateLimit(5) >= resolvePubMedCandidatePoolSize(5)) {
  throw new Error("Gemini candidate limit should be smaller than the fetched PubMed pool.");
}

if (resolvePubMedCandidatePoolSize(50) > 80) {
  throw new Error("PubMed candidate pool should stay bounded for Edge Function latency.");
}
