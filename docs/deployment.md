# Deployment Readiness

This guide lists the checks required before deploying the OncoGuide AI MVP.

## Environment Variables

Client-visible values:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Server-only Edge Function secrets:

- `SUPABASE_SERVICE_ROLE_KEY`
- `PUBLIC_DATA_SERVICE_KEY`
- `GEMINI_API_KEY`
- `OPENFDA_API_KEY` optional
- `OPENFDA_ACCOUNT_ID` optional
- `NCBI_API_KEY` optional, recommended for PubMed/NCBI E-utilities literature search

Do not expose server-only values with a `VITE_` prefix. Keep local `.env` files
out of source control; `.gitignore` already excludes `.env`, `.env.*`, and
local Wrangler files.

## Local Verification

Run these commands before deployment:

```bash
node --experimental-strip-types src/features/mvp-readiness.test.ts
npm test
npm run lint
npm run build
```

Expected non-blocking warnings:

- shadcn UI Fast Refresh warnings from generated UI component files
- Vite chunk-size warnings for large generated route bundles

## Vercel Deployment

The project is prepared for GitHub-to-Vercel deployment through Nitro. Vercel
sets the `VERCEL` environment variable during builds, and `vite.config.ts` uses
the Nitro `vercel` preset in that environment. Local builds without
`DEPLOY_TARGET=vercel` keep the existing Cloudflare Worker build path.

Use these Vercel project settings:

- Install command: `npm install`
- Build command: `npm run build`
- Output directory: leave empty

Add these environment variables in Vercel before the first production deploy:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

## Browser Smoke Test

Open the local development server and verify these routes load without console
errors:

- `/`
- `/patients`
- `/patients/PT-0001`
- `/patients/PT-0001/trials`
- `/patients/PT-0001/report`
- `/cohort`
- `/drugs`
- `/trials`
- `/settings/api`

The report page should allow Markdown copy and browser-print based PDF export.
The API status page may show missing secrets in local environments; that is a
configuration state, not a route failure.

## Literature Search

The literature search feature uses PubMed through NCBI E-utilities as the
authoritative biomedical literature source. `NCBI_API_KEY` is optional, but
recommended because it raises the E-utilities rate limit from the public default
of 3 requests per second to 10 requests per second. `GEMINI_API_KEY` is optional
for Korean AI interpretation; without it, the function still returns PubMed
metadata and abstracts.

Each PubMed ESearch and EFetch request has a 12 second timeout. A timed out
category is reported in the response `errors` array so the UI can show partial
PubMed results instead of waiting for the Supabase Edge Function wall-clock
timeout.

When Gemini is configured, `search-literature` sends the top PubMed papers to a
Gemini literature reranker chain (`gemini-3.1-pro-preview`, then
`gemini-2.5-flash-lite`, then `gemini-2.0-flash-lite`, then
`gemini-2.0-flash`) as separate category-scoped bounded requests. The request
uses a 60 second timeout. The AI output prioritizes Korean treatment and management
direction for the patient, followed by concrete next questions/actions for the
clinical visit, Korean title translations, and source paper interpretation.
Model-level timeouts and transient capacity/server errors such as 429, 502, or
503 advance to the next model in the chain. Capacity/server errors skip the
reduced-input retry because smaller input does not resolve model availability. If all fallback models fail or a
non-capacity error persists after the reduced retry, the category falls back to
locally ranked PubMed candidates and labels the AI interpretation as delayed. It
does not replace source verification or clinician judgment.

## Static Assets

The favicon is served from `public/favicon.svg`. Keep it as the custom
OncoGuide AI mark, and keep public asset paths absolute from the web root, for
example `/favicon.svg`.

## Safety Checks

Before release, confirm:

- No user-facing placeholder pages remain in top-level navigation.
- Report generation rejects forbidden medical claims.
- Safety notices remain visible on analysis, overview, and report surfaces.
- openFDA values are described only as spontaneous report signals.
- Clinical trial rows are described as candidates requiring source-site
  verification.
