import {
  fetchPubMedArticles,
  searchPubMed,
} from "../../supabase/functions/_shared/clients/pubmed.ts";

const createHangingFetch = (): typeof fetch =>
  ((_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      const rejectAbort = () => {
        const error = new Error("Aborted");
        error.name = "AbortError";
        reject(error);
      };

      if (signal?.aborted) {
        rejectAbort();
        return;
      }

      signal?.addEventListener("abort", rejectAbort, { once: true });
    })) as typeof fetch;

const expectTimeout = async (label: string, operation: () => Promise<unknown>) => {
  const result = await Promise.race([
    operation().then(
      () => ({ kind: "resolved" as const }),
      (error) => ({ kind: "rejected" as const, error }),
    ),
    new Promise<{ kind: "guard_timeout" }>((resolve) =>
      setTimeout(() => resolve({ kind: "guard_timeout" }), 250),
    ),
  ]);

  if (result.kind === "guard_timeout") {
    throw new Error(`${label} should abort before the guard timeout.`);
  }
  if (result.kind === "resolved") {
    throw new Error(`${label} should reject on timeout.`);
  }
  if (!(result.error instanceof Error) || !result.error.message.includes("timed out after 20ms")) {
    throw new Error(`${label} should report a PubMed timeout error.`);
  }
};

await expectTimeout("PubMed ESearch", () =>
  searchPubMed({
    query: "hepatocellular carcinoma",
    timeoutMs: 20,
    fetchImpl: createHangingFetch(),
  }),
);

await expectTimeout("PubMed EFetch", () =>
  fetchPubMedArticles(["12345678"], {
    timeoutMs: 20,
    fetchImpl: createHangingFetch(),
  }),
);
