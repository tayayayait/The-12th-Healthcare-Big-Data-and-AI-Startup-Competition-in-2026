import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const readText = (path: string) => readFileSync(join(root, path), "utf8");

const deploymentDocPath = "docs/deployment.md";

if (!existsSync(join(root, deploymentDocPath))) {
  throw new Error("deployment readiness documentation should exist.");
}

const docsIndex = readText("docs/index.md");
if (!docsIndex.includes("[Deployment Readiness](deployment.md)")) {
  throw new Error("deployment readiness documentation should be linked from docs/index.md.");
}

const gitignore = readText(".gitignore");
for (const pattern of [".env", ".env.*", "dist", ".wrangler/"]) {
  if (!gitignore.includes(pattern)) {
    throw new Error(`.gitignore should protect ${pattern}.`);
  }
}

const envExample = readText(".env.example");
for (const secretName of ["PUBLIC_DATA_SERVICE_KEY", "GEMINI_API_KEY", "OPENFDA_API_KEY", "NCBI_API_KEY"]) {
  if (!envExample.includes(`${secretName}=replace_with_`)) {
    throw new Error(`.env.example should use placeholders for ${secretName}.`);
  }
}

const deploymentDoc = readText(deploymentDocPath);
if (!deploymentDoc.includes("NCBI_API_KEY")) {
  throw new Error("deployment documentation should list NCBI_API_KEY for PubMed literature search.");
}

const literatureOrchestrator = readText("supabase/functions/_shared/analysis/literatureOrchestrator.ts");
for (const semanticScholarDependency of [
  "../clients/semanticScholar.ts",
  "searchSemanticScholar",
  "Semantic Scholar search failed",
  "analyzeLiteratureWithGemini",
]) {
  if (literatureOrchestrator.includes(semanticScholarDependency)) {
    throw new Error(`literature search should avoid slow per-category enrichers: ${semanticScholarDependency}`);
  }
}
for (const requiredLiteratureGuard of ["analyzeLiteratureBatchWithGemini", "GEMINI_TIMEOUT_MS"]) {
  if (!literatureOrchestrator.includes(requiredLiteratureGuard)) {
    throw new Error(`literature AI guidance should use a bounded batch call: ${requiredLiteratureGuard}`);
  }
}
if (!literatureOrchestrator.includes("managementDirection")) {
  throw new Error("literature AI guidance should expose treatment and management direction.");
}

for (const route of ["src/routes/cohort.tsx", "src/routes/drugs.tsx", "src/routes/trials.tsx"]) {
  if (!existsSync(join(root, route))) {
    continue;
  }

  const content = readText(route);
  for (const phrase of ["준비 중", "ComingSoon"]) {
    if (content.includes(phrase)) {
      throw new Error(`${route} should not expose placeholder phrase: ${phrase}`);
    }
  }
}

const rootRoute = readText("src/routes/__root.tsx");
for (const phrase of ["Generated Project", "Template App"]) {
  if (rootRoute.includes(phrase)) {
    throw new Error(`root metadata should not contain template phrase: ${phrase}`);
  }
}

if (!existsSync(join(root, "public/favicon.svg"))) {
  throw new Error("favicon.svg should be present for browser smoke tests.");
}

const reportSchemas = readText("src/features/reports/reportSchemas.ts");
for (const phrase of [
  "정확한 생존율 예측",
  "부작용 발생을 확정적으로 예측",
  "AI가 치료법을 결정",
  "의료기기 인증 완료",
  "의사 없이 치료 판단 가능",
]) {
  if (!reportSchemas.includes(phrase)) {
    throw new Error(`forbidden report phrase should be blocked: ${phrase}`);
  }
}
