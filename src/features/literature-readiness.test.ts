import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const readText = (path: string) => readFileSync(join(root, path), "utf8");

const externalApiDoc = readText("docs/api/external-api-clients.md");
for (const requiredPhrase of [
  "EvidenceProfile",
  "applicabilityLevel",
  "Unknown PMIDs are ignored",
  "excluded",
  "background",
]) {
  if (!externalApiDoc.includes(requiredPhrase)) {
    throw new Error(`PubMed literature API documentation should mention: ${requiredPhrase}`);
  }
}

const literatureOrchestrator = readText("supabase/functions/_shared/analysis/literatureOrchestrator.ts");
if (!literatureOrchestrator.includes("const GEMINI_TIMEOUT_MS = 60000")) {
  throw new Error("PubMed Gemini guidance timeout should be set to 60 seconds.");
}

const deploymentDoc = readText("docs/deployment.md");
if (!deploymentDoc.includes("60 second timeout")) {
  throw new Error("Deployment documentation should mention the 60 second PubMed Gemini timeout.");
}

const reportDoc = readText("docs/architecture/report-generation.md");
for (const requiredPhrase of [
  "filtered and scored before AI interpretation",
  "must not be treated as the original search authority",
  "uninterpreted PubMed metadata is not shown as patient guidance",
]) {
  if (!reportDoc.includes(requiredPhrase)) {
    throw new Error(`Report generation documentation should mention: ${requiredPhrase}`);
  }
}
