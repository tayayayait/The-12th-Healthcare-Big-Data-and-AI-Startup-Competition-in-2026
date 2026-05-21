# External API Clients

## Scope

Phase 3 adds deterministic client helpers for the external data sources used by
`analyze-patient`. These modules live under
`supabase/functions/_shared/clients` so Edge Functions can reuse the same URL
builders and response mappers.

## Modules

- `common.ts`
  - `fetchJson` wrapper with timeout support and normalized status metadata.
  - `readPath`, `ensureArray`, `stringValue`, and `numberValue` helpers for
    inconsistent public API payloads.
- `rxnorm.ts`
  - RxCUI lookup URL: `https://rxnav.nlm.nih.gov/REST/rxcui.json?name=...`
  - Properties URL: `/REST/rxcui/{rxcui}/properties.json`
  - Related concepts URL: `/REST/rxcui/{rxcui}/related.json?tty=BN+SBD+SCD`
  - Internal Korean brand dictionary for known oncology drugs.
- `hiraDrugIngredient.ts`
  - HIRA ingredient/effect URL:
    `http://apis.data.go.kr/B551182/msupCmpnMeftInfoService/getMajorCmpnNmCdList`
  - Maps singleton or array `items.item` responses into a stable item array.
- `hiraDrugUsage.ts`
  - HIRA drug usage base URL:
    `http://apis.data.go.kr/B551182/msupUserInfoService1.2`
  - Supports the 12 documented `1.2` operations for ingredient, therapeutic
    class, ATC level 3, and ATC level 4 usage by area, institution class, or
    disease.
  - Parses XML responses and maps confirmed fields such as `diagYm`,
    `insupTpCd`, `meftDivNo`, `meftDivNoNm`, `sidoCd`, `sidoCdNm`, `sgguCd`,
    `sgguCdNm`, `st3SickSym`, `st3SickSymNm`, `totUseQty`, and `msupUseAmt`.
- `hiraDisease.ts`
  - HIRA disease information base URL:
    `http://apis.data.go.kr/B551182/diseaseInfoService1`
  - Uses the current public-data portal operation names with the `1` suffix:
    `getDissNameCodeList1`, `getDissByGenderAgeStats1`,
    `getDissByHsptlzFrgnStats1`, `getDissByClassesStats1`, and
    `getDissByAreaStats1`.
  - Parses XML responses for disease code/name lookup and aggregate statistics
    by sex/age, inpatient/outpatient split, institution class, and area.
- `nccLiver.ts`
  - National Cancer Center liver diagnosis URL:
    `http://apis.data.go.kr/B551172/Liver13/lvlDiagByType`
  - Maps diagnosis distribution rows and numeric numerator/denominator fields.
- `openFdaDrugEvent.ts`
  - openFDA adverse event URL:
    `https://api.fda.gov/drug/event.json`
  - Builds exact generic-name searches and reaction count queries.
  - Summarizes returned report count, serious report count, drug names, and
    reaction terms.
- `clinicalTrials.ts`
  - ClinicalTrials.gov v2 studies URL:
    `https://clinicaltrials.gov/api/v2/studies`
  - Maps NCT ID, title, recruitment status, phase, condition, intervention,
    location, study description, eligibility criteria, study design, enrollment,
    age/sex, key date fields, posted outcome measures, and adverse-event group
    summaries.
  - Scores candidates using condition, intervention, recruiting status, and
    preferred country matches.
- `pubmed.ts`
  - PubMed E-utilities search URL:
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi`
  - PubMed E-utilities fetch URL:
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi`
  - Builds category-specific biomedical literature queries and maps PMID, DOI,
    title, abstract, authors, journal, year, publication types, and MeSH terms.
  - Applies a 12 second per-request timeout to both ESearch and EFetch calls.

## Current Integration

`supabase/functions/analyze-patient/index.ts` uses the shared clients through
`supabase/functions/_shared/analysis/analysisOrchestrator.ts`. The orchestrator
builds evidence summaries for RxNorm, HIRA drug ingredient data, optional HIRA
drug usage claims statistics, optional HIRA disease claims statistics, National
Cancer Center liver diagnosis data, openFDA adverse events, and
ClinicalTrials.gov trials.

HIRA and National Cancer Center clients require `PUBLIC_DATA_SERVICE_KEY` from
Edge Function secrets. Public data keys remain server-only and must not be sent
to browser code.

When `GEMINI_API_KEY` is configured, `analyze-patient` sends the top
ClinicalTrials.gov candidates' structured fields to Gemini to generate Korean
patient-facing summaries. The NCT ID and source URL remain the verification
authority; AI text is explanatory only.

`search-literature` uses PubMed/NCBI E-utilities for patient-specific literature
search. `NCBI_API_KEY` is optional and server-only; it is recommended for higher
rate limits. When `GEMINI_API_KEY` is configured, the function sends the top
PubMed records to a Gemini literature reranker chain
(`gemini-3.1-pro-preview`, then `gemini-2.5-flash-lite`, then
`gemini-2.0-flash-lite`, then `gemini-2.0-flash`) as separate category-scoped
bounded requests to produce Korean treatment and management direction, concrete
next questions/actions, Korean source-title translations, and paper-level
applicability notes. Model-level timeouts and transient capacity/server errors
such as 429, 502, or 503 advance to the next model in the chain. If a category Gemini request still
fails after the configured model chain, that category falls back to the locally
ranked PubMed candidates and labels the result as AI-interpretation delayed
instead of hiding all papers.

Before the Gemini batch call, PubMed candidates pass through a generic evidence
selection layer. The layer uses an `EvidenceProfile` for condition aliases,
broader disease terms, stage terms, treatment aliases, category terms, and known
mismatch terms. It hard-excludes records with no abstract, non-human-only
signals, low-value publication types such as comments or news, adult-patient
queries matched to pediatric-only records, and records centered on a known
mismatched condition. Remaining candidates receive a relevance score from
condition, treatment, stage/population, category, evidence-type, and recency
signals. Gemini receives the highest-scoring candidates only; it remains
responsible for final clinical applicability interpretation.

The Gemini literature batch response is treated as a reranker result, not as a
new source list. Each paper-level item must return an input PMID and an
`applicabilityLevel` of `direct`, `indirect`, `background`, or `excluded`.
Unknown PMIDs are ignored instead of being applied by list position. Papers
classified as `excluded` or `background` are forced out of patient guide
recommendations.

The literature prompt is written for patient-specific action guidance, not for
plain paper summaries. Gemini must separate diet, lifestyle, drug therapy, and
surgery roles, and must express patient-facing applicability as Korean prose.
If a model returns raw internal levels such as `direct` or `indirect` in the
display text, the server normalizes them to Korean applicability sentences
before the UI stores or renders them.

The UI display count is intentionally separate from the PubMed fetch count. For
the default five-paper display, `search-literature` fetches a broader PubMed
candidate pool, ranks it locally, and sends a small bounded subset per category
to Gemini so the model can choose the patient-relevant records. The function
does not send every PubMed match because category searches can return tens of
thousands of records and would exceed Edge Function latency and model context
limits. Gemini candidate batches are split by category and intentionally kept
small enough to avoid consuming the Edge Function wall-clock budget before
fallback handling can run.

## External Documentation Checked

- RxNorm API: `https://lhncbc.nlm.nih.gov/RxNav/APIs/index.html`
- RxNorm RxCUI lookup: `https://lhncbc.nlm.nih.gov/RxNav/APIs/api-RxNorm.findRxcuiByString.html`
- RxNorm properties: `https://lhncbc.nlm.nih.gov/RxNav/APIs/api-RxNorm.getRxConceptProperties.html`
- openFDA query syntax: `https://open.fda.gov/apis/query-syntax/`
- openFDA drug adverse events: `https://open.fda.gov/apis/drug/event/`
- National Cancer Center liver diagnosis API: `https://www.data.go.kr/data/15096179/openapi.do`
- HIRA drug ingredient/effect API: `https://opendata.hira.or.kr/op/opc/selectOpnsApi.do?sno=1501`
- HIRA drug usage API: `https://www.data.go.kr/data/15047819/openapi.do`
- HIRA disease information API: `https://www.data.go.kr/data/15119055/openapi.do`
- ClinicalTrials.gov API: `https://clinicaltrials.gov/data-api/api`
- NCBI E-utilities API: `https://www.ncbi.nlm.nih.gov/books/NBK25501/`
- PubMed API rate limits: `https://support.nlm.nih.gov/knowledgebase/article/KA-05316/en-us`

## Limitations

- These clients are source-specific mappers. Persistence is handled by
  `analyze-patient` after orchestration.
- Public data APIs can return XML by default. The implemented builders request
  JSON where the public documentation supports it. The HIRA drug usage client
  intentionally parses XML because the verified `msupUserInfoService1.2`
  endpoints return normal XML responses.
- HIRA drug usage statistics are aggregate reimbursement claims usage data. They
  do not measure efficacy, incidence, causality, or individual patient risk.
- The 2024 HIRA disease guide lists `diseaseInfoService/{operation}`, but the
  current public-data portal and live requests use
  `diseaseInfoService1/{operation}1`. The client follows the live endpoint.
- HIRA disease statistics are aggregate reimbursement claims statistics. They
  do not measure prognosis or individual patient risk.
- RxNorm does not guarantee one-to-one mapping with Korean HIRA ingredient codes.
  HIRA ingredient code mapping remains the authoritative Korean reimbursement
  mapping.
- openFDA adverse events are reporting signals, not incidence, causality, or
  clinical risk estimates.
