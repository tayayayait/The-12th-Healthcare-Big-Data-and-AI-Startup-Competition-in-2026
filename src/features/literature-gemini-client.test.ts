import { analyzeLiteratureBatchWithGemini } from "../../supabase/functions/_shared/clients/gemini.ts";

const hangingFetch: typeof fetch = ((_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    const rejectAbort = () => {
      const error = new Error("Aborted");
      error.name = "AbortError";
      reject(error);
    };

    if (init?.signal?.aborted) {
      rejectAbort();
      return;
    }

    init?.signal?.addEventListener("abort", rejectAbort, { once: true });
  })) as typeof fetch;

const result = await Promise.race([
  analyzeLiteratureBatchWithGemini(
    {
      cancerType: "hepatocellular carcinoma",
      stage: "BCLC B",
      drugName: "sorafenib",
      categories: [
        {
          category: "lifestyle",
          categoryLabel: "생활습관",
          papers: [
            {
              pmid: "12345678",
              title: "Physical activity and cancer outcomes",
              abstract: "A systematic review of physical activity interventions.",
              journal: "Test Journal",
              year: 2025,
              evidenceLevel: "meta_analysis",
            },
          ],
        },
      ],
    },
    "test-api-key",
    { timeoutMs: 20, fetchImpl: hangingFetch },
  ).then(
    () => ({ kind: "resolved" as const }),
    (error) => ({ kind: "rejected" as const, error }),
  ),
  new Promise<{ kind: "guard_timeout" }>((resolve) =>
    setTimeout(() => resolve({ kind: "guard_timeout" }), 250),
  ),
]);

if (result.kind === "guard_timeout") {
  throw new Error("Gemini literature guidance should abort before the guard timeout.");
}
if (result.kind === "resolved") {
  throw new Error("Gemini literature guidance should reject on timeout.");
}
if (!(result.error instanceof Error) || !result.error.message.includes("timed out after 20ms")) {
  throw new Error("Gemini literature guidance should report a timeout error.");
}
