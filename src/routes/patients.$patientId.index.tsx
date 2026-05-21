import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  BarChart,
  Bar,
} from "recharts";
import {
  Pill,
  FlaskConical,
  BookOpen,
  Utensils,
  HeartPulse,
  Syringe,
  Stethoscope,
  Users,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { Route as PatientRoute } from "./patients.$patientId";
import { Badge, SourceBadge, TrialStatusBadge, MatchScoreBar } from "@/components/status-badge";
import { SafetyNotice } from "@/components/safety-notice";
import type {
  LiteratureSearchResponse,
  LiteratureCategoryResult,
} from "@/features/literature/literatureSchemas";
import { CATEGORY_LABELS, EVIDENCE_LEVEL_LABELS } from "@/features/literature/literatureSchemas";
import { executeLiteratureSearch } from "@/features/literature/literatureService";
import {
  getPaperDisplayTitle,
  getPaperGuideInterpretation,
} from "@/features/literature/literatureDisplay";
import { getVisiblePatientGuidePapers } from "@/features/literature/literatureVisibility";

export const Route = createFileRoute("/patients/$patientId/")({
  component: DashboardPage,
});

const survivalData = [
  { t: "0", cohort: 100, patient: 100 },
  { t: "3개월", cohort: 92, patient: 88 },
  { t: "6개월", cohort: 81, patient: 72 },
  { t: "12개월", cohort: 64, patient: 51 },
];

const textValue = (value: unknown, fallback = "확실한 정보 없음") =>
  typeof value === "string" && value.trim() ? value : fallback;

const numberValue = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const ADVERSE_REACTION_LABELS: Record<string, string> = {
  "ABDOMINAL PAIN": "복통",
  "ALANINE AMINOTRANSFERASE INCREASED": "ALT 증가",
  ANAEMIA: "빈혈",
  ANEMIA: "빈혈",
  ANOREXIA: "식욕부진",
  "ASPARTATE AMINOTRANSFERASE INCREASED": "AST 증가",
  ASTHENIA: "무력증",
  CONSTIPATION: "변비",
  DEATH: "사망",
  "DECREASED APPETITE": "식욕 감소",
  DIARRHEA: "설사",
  DIARRHOEA: "설사",
  "DISEASE PROGRESSION": "질병 진행",
  DIZZINESS: "어지럼",
  DYSPNEA: "호흡곤란",
  DYSPNOEA: "호흡곤란",
  FATIGUE: "피로",
  "HAND FOOT SKIN REACTION": "수족피부반응",
  "HAND FOOT SYNDROME": "수족증후군",
  HEADACHE: "두통",
  "HEPATIC FAILURE": "간부전",
  HYPERTENSION: "고혈압",
  MALAISE: "권태감",
  "MALIGNANT NEOPLASM PROGRESSION": "악성종양 진행",
  NAUSEA: "오심",
  "NEOPLASM PROGRESSION": "종양 진행",
  NEUTROPENIA: "호중구 감소증",
  PAIN: "통증",
  "PALMAR PLANTAR ERYTHRODYSAESTHESIA SYNDROME": "수족증후군",
  PRURITUS: "가려움",
  PYREXIA: "발열",
  RASH: "발진",
  STOMATITIS: "구내염",
  THROMBOCYTOPENIA: "혈소판 감소증",
  VOMITING: "구토",
  "WEIGHT DECREASED": "체중 감소",
};

const normalizeAdverseReaction = (value: string) =>
  value.trim().replace(/[_-]+/g, " ").replace(/\s+/g, " ").toUpperCase();

const formatAdverseReactionLabel = (reaction: string) =>
  /[가-힣]/.test(reaction)
    ? reaction
    : (ADVERSE_REACTION_LABELS[normalizeAdverseReaction(reaction)] ?? reaction);

const TRIAL_TERM_LABELS: Record<string, string> = {
  "advanced hepatocellular carcinoma": "진행성 간세포암",
  "advanced hcc": "진행성 간세포암",
  "unresectable hepatocellular carcinoma": "절제 불가능한 간세포암",
  "unresectable hcc": "절제 불가능한 간세포암",
  "hepatocellular carcinoma": "간세포암",
  "liver cancer": "간암",
  hcc: "간세포암",
  "bclc b": "BCLC B 병기",
  atezolizumab: "아테졸리주맙",
  bevacizumab: "베바시주맙",
  sorafenib: "소라페닙",
  durvalumab: "더발루맙",
  tremelimumab: "트레멜리무맙",
  lenvatinib: "렌바티닙",
  pembrolizumab: "펨브롤리주맙",
  regorafenib: "레고라페닙",
  cabozantinib: "카보잔티닙",
  placebo: "위약",
  tace: "경동맥화학색전술",
};

const TRIAL_TITLE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bPhase\s*III\b/gi, "3상"],
  [/\bPhase\s*II\b/gi, "2상"],
  [/\bPhase\s*I\b/gi, "1상"],
  [/\bFirst[-\s]?Line\b/gi, "1차 치료"],
  [/\bIntermediate\s+HCC\b/gi, "중간 병기 간세포암"],
  [/\bAdvanced\s+Hepatocellular\s+Carcinoma\b/gi, "진행성 간세포암"],
  [/\bAdvanced\s+HCC\b/gi, "진행성 간세포암"],
  [/\bUnresectable\s+Hepatocellular\s+Carcinoma\b/gi, "절제 불가능한 간세포암"],
  [/\bUnresectable\s+HCC\b/gi, "절제 불가능한 간세포암"],
  [/\bHepatocellular\s+Carcinoma\b/gi, "간세포암"],
  [/\bLiver\s+Cancer\b/gi, "간암"],
  [/\bHCC\b/gi, "간세포암"],
  [/\bAtezolizumab\b/gi, "아테졸리주맙"],
  [/\bBevacizumab\b/gi, "베바시주맙"],
  [/\bSorafenib\b/gi, "소라페닙"],
  [/\bDurvalumab\b/gi, "더발루맙"],
  [/\bTremelimumab\b/gi, "트레멜리무맙"],
  [/\bLenvatinib\b/gi, "렌바티닙"],
  [/\bPembrolizumab\b/gi, "펨브롤리주맙"],
  [/\bRegorafenib\b/gi, "레고라페닙"],
  [/\bCabozantinib\b/gi, "카보잔티닙"],
  [/\bPlacebo\b/gi, "위약"],
  [/\bTACE\b/gi, "경동맥화학색전술"],
  [/\bvs\.?\b/gi, "비교"],
  [/\bin\b/gi, "대상"],
  [/\bfor\b/gi, "대상"],
  [/\bwith\b/gi, "병용"],
  [/\band\b/gi, "및"],
];

const PHASE_LABELS: Record<string, string> = {
  EARLY_PHASE1: "초기 1상",
  PHASE1: "1상",
  PHASE2: "2상",
  PHASE3: "3상",
  PHASE4: "4상",
  NA: "해당 없음",
};

const COUNTRY_LABELS: Record<string, string> = {
  "Korea, Republic of": "한국",
  "Republic of Korea": "한국",
  "South Korea": "한국",
  "United States": "미국",
};

const normalizeTrialTerm = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

const koreanizeClinicalTrialText = (value: string) => {
  const exactLabel = TRIAL_TERM_LABELS[normalizeTrialTerm(value)];
  if (exactLabel) {
    return exactLabel;
  }

  const replaced = TRIAL_TITLE_REPLACEMENTS.reduce(
    (label, [pattern, replacement]) => label.replace(pattern, replacement),
    value,
  )
    .replace(/\s*\+\s*/g, " + ")
    .replace(/\s*\/\s*/g, " / ")
    .replace(/\s+/g, " ")
    .trim();

  const comparisonMatch = replaced.match(/^(.+?) 비교 (.+?) 대상 (.+)$/);
  if (comparisonMatch) {
    const [, left = "", right = "", target = ""] = comparisonMatch;
    return `${left}과 ${right} 비교: ${target}`;
  }

  const targetMatch = replaced.match(/^(.+?) 대상 (.+)$/);
  if (targetMatch) {
    const [, treatment = "", target = ""] = targetMatch;
    return `${target} 대상 ${treatment}`;
  }

  return replaced;
};

const formatTrialPhase = (phase: string) => {
  const normalized = phase.toUpperCase().replace(/[\s-]/g, "_");
  const directLabel = PHASE_LABELS[normalized] ?? PHASE_LABELS[normalized.replace(/_/g, "")];
  if (directLabel) {
    return directLabel;
  }

  return koreanizeClinicalTrialText(phase);
};

const formatTrialCountry = (country?: string) =>
  country ? (COUNTRY_LABELS[country] ?? country) : "국가 미확인";

const formatTrialLocation = (location: { facility?: string; country?: string } | undefined) => {
  const facility = location?.facility ?? "기관 미확인";
  return `${facility} · ${formatTrialCountry(location?.country)}`;
};

function DashboardPage() {
  const { patient, analysis } = PatientRoute.useLoaderData();
  const primaryIngredient = analysis.hiraDrugIngredients[0];
  const adverseData =
    analysis.adverseEventSignal?.topReactions.map((item) => ({
      name: formatAdverseReactionLabel(item.reaction),
      count: item.count,
    })) ?? [];
  const trials = analysis.trialCandidates.slice(0, 3);

  const isAnalysisReady = analysis.status === "success" || analysis.status === "partial_success";
  const literatureCachePatientId = patient.databaseId;

  const queryClient = useQueryClient();

  // AI 생활 가이드 상태 (React Query 캐싱 적용)
  const {
    data: guideResponse,
    isFetching,
    isError,
    error,
  } = useQuery({
    queryKey: ["literature-search", "ko-management-v2", patient.id],
    queryFn: () =>
      executeLiteratureSearch(
        {
          patientId: patient.id,
          cancerType: patient.cancerType,
          stage: patient.stage,
          patientAge: patient.age > 0 ? patient.age : null,
          drugName: patient.treatmentDrug,
          comorbidities: patient.comorbidities ?? [],
          recentYears: 10,
          categories: ["diet", "lifestyle", "drug_therapy", "surgery"],
          maxResultsPerCategory: 5,
        },
        { cachePatientId: literatureCachePatientId },
      ),
    enabled: isAnalysisReady,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 60, // 1시간 캐시 유지
  });

  const refreshMutation = useMutation({
    mutationFn: () =>
      executeLiteratureSearch(
        {
          patientId: patient.id,
          cancerType: patient.cancerType,
          stage: patient.stage,
          patientAge: patient.age > 0 ? patient.age : null,
          drugName: patient.treatmentDrug,
          comorbidities: patient.comorbidities ?? [],
          recentYears: 10,
          categories: ["diet", "lifestyle", "drug_therapy", "surgery"],
          maxResultsPerCategory: 5,
        },
        { forceRefresh: true, cachePatientId: literatureCachePatientId },
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(["literature-search", "ko-management-v2", patient.id], data);
    },
  });

  const isActuallyFetching = isFetching || refreshMutation.isPending;

  const guideStatus = isActuallyFetching
    ? "searching"
    : isError || refreshMutation.isError
      ? "error"
      : guideResponse || refreshMutation.isSuccess
        ? "success"
        : "idle";

  const guideError =
    error instanceof Error
      ? error.message
      : refreshMutation.error instanceof Error
        ? refreshMutation.error.message
        : "논문 검색 중 오류가 발생했습니다.";

  const handleGuideSearch = () => {
    refreshMutation.mutate();
  };

  return (
    <div className="grid grid-cols-12 gap-4 p-6">
      {(analysis.status === "partial_success" ||
        analysis.status === "failed" ||
        analysis.loadError) && (
        <section className="col-span-12 rounded-lg border border-warning/40 bg-warning/10 p-3 text-[13px] text-warning">
          일부 근거 데이터가 누락되었습니다.
          {analysis.loadError ? ` ${analysis.loadError}` : ""}
        </section>
      )}

      <Card className="col-span-12 xl:col-span-5" title="예후 참고 그래프">
        <div className="h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={survivalData} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
              <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" />
              <XAxis dataKey="t" stroke="#64748B" fontSize={12} />
              <YAxis stroke="#64748B" fontSize={12} domain={[0, 100]} unit="%" />
              <Tooltip
                contentStyle={{
                  background: "#FFF",
                  border: "1px solid #D9E2EC",
                  borderRadius: 6,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="cohort"
                name="유사 환자군"
                stroke="#0F766E"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="patient"
                name="입력 환자 참고선"
                stroke="#D97706"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <SafetyNotice compact />
      </Card>

      <Card className="col-span-12 xl:col-span-3" title="근거 요약">
        <div className="space-y-3 text-[13px]">
          <div>
            <div className="mb-1 text-[12px] font-semibold text-muted-foreground">환자 상태</div>
            <p>
              {patient.cancerType} {patient.stage} 환자
              <SourceBadge source="NCC" />
            </p>
          </div>
          <div>
            <div className="mb-1 text-[12px] font-semibold text-muted-foreground">
              이상사례 신호
            </div>
            <p>
              {analysis.adverseEventSignal
                ? `openFDA 신고 ${analysis.adverseEventSignal.totalReports ?? "확실한 정보 없음"}건`
                : "확실한 정보 없음"}{" "}
              <SourceBadge source="openFDA" />
            </p>
          </div>
          <div>
            <div className="mb-1 text-[12px] font-semibold text-muted-foreground">
              임상시험 후보
            </div>
            <p>
              {analysis.trialCandidates.length}건
              <SourceBadge source="ClinicalTrials" />
            </p>
          </div>
        </div>
      </Card>

      <Card
        className="col-span-12 md:col-span-4"
        title="항암제 성분"
        icon={<Pill className="h-4 w-4" />}
      >
        <dl className="space-y-1.5 text-[13px]">
          <Row k="일반명" v={textValue(primaryIngredient?.gnlNm, patient.treatmentDrug)} />
          <Row k="RxCUI" v={analysis.rxnorm.rxcuis[0] ?? patient.treatmentDrugRx} />
          <Row k="약효분류" v={textValue(primaryIngredient?.divNm)} />
          <Row
            k="제형/투여"
            v={`${textValue(primaryIngredient?.fomnTpNm)} / ${textValue(primaryIngredient?.injcPthNm)}`}
          />
          <Row
            k="함량"
            v={`${textValue(primaryIngredient?.iqtyTxt)} ${textValue(primaryIngredient?.unit, "")}`.trim()}
          />
        </dl>
        <div className="mt-2 flex gap-1">
          <SourceBadge source="HIRA" />
          <SourceBadge source="RxNorm" />
        </div>
      </Card>

      <Card className="col-span-12 md:col-span-4" title="부작용 근거">
        {adverseData.length > 0 ? (
          <>
            <div className="h-[180px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={adverseData} layout="vertical" margin={{ left: 24, right: 8 }}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" />
                  <XAxis type="number" stroke="#64748B" fontSize={11} />
                  <YAxis
                    dataKey="name"
                    type="category"
                    stroke="#64748B"
                    fontSize={11}
                    width={110}
                  />
                  <Tooltip
                    contentStyle={{ background: "#FFF", border: "1px solid #D9E2EC", fontSize: 12 }}
                  />
                  <Bar dataKey="count" fill="#DC2626" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              openFDA 자발 신고 집계입니다. 발생률로 해석하지 않습니다.
            </div>
          </>
        ) : (
          <EmptyState text="표시할 openFDA 근거가 없습니다." />
        )}
      </Card>

      <Card
        className="col-span-12"
        title="임상시험 후보"
        icon={<FlaskConical className="h-4 w-4" />}
      >
        <p className="mb-3 text-[12px] text-muted-foreground">
          이 환자의 암종·약물을 기준으로 ClinicalTrials.gov에서 탐색한 임상시험 후보{" "}
          <strong>{analysis.trialCandidates.length}건</strong> 중 적합도 상위 {trials.length}건을
          한국어 우선으로 표시합니다.
        </p>

        <div className="mb-3 rounded-md border border-border/60 bg-muted/30 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">표시 기준:</span> API 원문은 영어이므로
          화면에서는 질환명, 약물명, 임상 단계, 모집 상태를 한국어로 먼저 표시합니다. NCT 번호와
          영문 원문 제목은 원본 대조용으로 유지합니다.
        </div>

        <div className="mb-3 rounded-md border border-border/60 bg-background px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">후보점수 기준:</span> 질환 일치 +40 · 약물
          일치 +30 · 모집 상태 +20 · 한국 소재 +10 (100점 만점){" "}
          <span className="ml-1 text-danger">참여 가능 확정값이 아닙니다.</span>
        </div>

        {trials.length > 0 ? (
          <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-[12px]">
            {trials.map((trial) => {
              const localizedTitle = koreanizeClinicalTrialText(trial.title);
              const hasLocalizedTitle = localizedTitle !== trial.title;
              const phaseLabel =
                trial.phases.length > 0
                  ? trial.phases.map(formatTrialPhase).join(", ")
                  : "임상 단계 미확인";

              return (
                <li
                  key={trial.nctId}
                  className="rounded-lg border border-border bg-muted/20 p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <a
                      href={`https://clinicaltrials.gov/study/${trial.nctId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[11px] text-primary hover:underline"
                    >
                      {trial.nctId}
                    </a>
                    <TrialStatusBadge status={trial.status} />
                  </div>

                  <div className="mt-2">
                    <MatchScoreBar score={trial.matchScore} />
                  </div>

                  <div className="mt-2 text-[13px] font-semibold leading-snug text-foreground">
                    {localizedTitle}
                  </div>
                  {hasLocalizedTitle && (
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                      영문 원문: {trial.title}
                    </p>
                  )}

                  <div className="mt-1 text-muted-foreground">
                    {phaseLabel} · {formatTrialLocation(trial.locations[0])}
                  </div>

                  {/* 조건(conditions) 태그 */}
                  {trial.conditions.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      <span className="text-[10px] font-semibold text-muted-foreground">질환:</span>
                      {trial.conditions.map((cond, condIdx) => (
                        <span
                          key={`${condIdx}-${cond}`}
                          title={cond}
                          className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-medium text-[#059669]"
                        >
                          {koreanizeClinicalTrialText(cond)}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* 중재(interventions) 태그 */}
                  {trial.interventions.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      <span className="text-[10px] font-semibold text-muted-foreground">중재:</span>
                      {trial.interventions.map((intv, intvIdx) => (
                        <span
                          key={`${intvIdx}-${intv}`}
                          title={intv}
                          className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-medium text-[#2563EB]"
                        >
                          {koreanizeClinicalTrialText(intv)}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* AI 링크 요약 */}
                  {(trial.summaryKo || trial.recommendationRationale) && (
                    <div className="mt-3 rounded-md bg-[#F5F3FF] p-3 border border-[#EDE9FE]">
                      <div className="flex items-center gap-1.5 mb-2">
                        <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />
                        <span className="text-[11px] font-bold text-[#7C3AED]">AI 링크 요약</span>
                      </div>
                      {trial.summaryKo && (
                        <p className="text-[12px] font-medium text-foreground mb-1.5">
                          {trial.summaryKo}
                        </p>
                      )}
                      {trial.recommendationRationale && (
                        <p className="text-[11px] text-muted-foreground leading-relaxed">
                          <span className="font-semibold text-foreground/80">
                            표시 이유/확인할 점:
                          </span>{" "}
                          {trial.recommendationRationale}
                        </p>
                      )}
                      <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
                        AI 요약은 ClinicalTrials.gov 구조화 원문을 쉽게 풀어쓴 보조 설명입니다. 실제
                        참여 가능 여부는 원문과 담당의 확인이 필요합니다.
                      </p>
                    </div>
                  )}

                  {(trial.resultSummaryKo || trial.resultDetailKo) && (
                    <div className="mt-3 rounded-md border border-[#DCFCE7] bg-[#F0FDF4] p-3">
                      <div className="mb-2 text-[11px] font-bold text-[#047857]">
                        연구 결과 요약
                      </div>
                      {trial.resultSummaryKo && (
                        <p className="mb-1.5 text-[12px] font-medium leading-relaxed text-foreground">
                          {trial.resultSummaryKo}
                        </p>
                      )}
                      {trial.resultDetailKo && (
                        <p className="text-[11px] leading-relaxed text-muted-foreground">
                          {trial.resultDetailKo}
                        </p>
                      )}
                      <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
                        결과 요약은 ClinicalTrials.gov 게시 결과를 한국어로 풀어쓴 설명입니다. 치료
                        효과 확정이나 개인별 예후 예측으로 해석하지 않습니다.
                      </p>
                    </div>
                  )}

                  {/* ClinicalTrials.gov 링크 */}
                  <div className="mt-3 border-t border-border/60 pt-2 flex items-center justify-between">
                    <a
                      href={`https://clinicaltrials.gov/study/${trial.nctId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      ClinicalTrials.gov에서 보기
                    </a>
                    {trial.summaryKo && <SourceBadge source="AI 요약" />}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState text="표시할 임상시험 후보가 없습니다." />
        )}
        <div className="mt-2 flex gap-1">
          <SourceBadge source="ClinicalTrials" />
        </div>
      </Card>

      {/* ── 유사 환자군 통계 ──────────────────────── */}
      <CohortStatsSection analysis={analysis} patient={patient} />

      {/* ── PubMed 생활 근거 ─────────────────────────── */}
      <Card
        className="col-span-12"
        title="PubMed 생활 근거"
        icon={<BookOpen className="h-4 w-4" />}
      >
        <p className="mb-3 text-[12px] text-muted-foreground">
          PubMed 의학 논문을 분석하여, 이 환자의 암종·병기·약물에 맞는{" "}
          <strong>식단, 생활 습관, 약물, 수술</strong>에 대한 최신 연구를 한국어 실행 가이드로
          정리합니다.
        </p>

        {guideStatus === "idle" && (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 py-8">
            <div className="flex gap-3 text-muted-foreground">
              <Utensils className="h-5 w-5" />
              <HeartPulse className="h-5 w-5" />
              <Syringe className="h-5 w-5" />
              <Stethoscope className="h-5 w-5" />
            </div>
            {analysis.status === "success" || analysis.status === "partial_success" ? (
              <>
                <p className="text-[13px] text-muted-foreground">
                  논문 검색을 준비하고 있습니다...
                </p>
              </>
            ) : (
              <>
                <p className="text-[13px] text-muted-foreground">
                  환자 분석이 완료되면 자동으로 논문 검색이 시작됩니다
                </p>
                <button
                  onClick={handleGuideSearch}
                  className="inline-flex h-[36px] items-center gap-2 rounded-md bg-[#0F766E] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#0B5F59]"
                >
                  <BookOpen className="h-4 w-4" />
                  수동으로 검색 시작
                </button>
              </>
            )}
          </div>
        )}

        {guideStatus === "searching" && (
          <div className="flex flex-col items-center gap-3 py-10">
            <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-primary border-t-transparent" />
            <p className="text-[13px] text-muted-foreground">
              PubMed 논문을 검색하고 AI가 한국어로 해석하고 있습니다...
            </p>
            <p className="text-[11px] text-muted-foreground">
              근거 논문을 요약한 뒤 환자가 확인해야 할 일을 정리합니다
            </p>
          </div>
        )}

        {guideStatus === "error" && (
          <div className="rounded-lg border border-danger/40 bg-danger/10 p-4 text-[13px]">
            <p className="font-semibold text-danger">검색 실패</p>
            <p className="mt-1 text-muted-foreground">{guideError}</p>
            <button
              onClick={handleGuideSearch}
              className="mt-2 text-[12px] font-semibold text-primary hover:underline"
            >
              다시 시도
            </button>
          </div>
        )}

        {guideStatus === "success" && guideResponse && (
          <div className="space-y-4">
            {guideResponse.errors.length > 0 && (
              <div className="rounded-lg border border-warning/40 bg-warning/10 p-2 text-[12px] text-warning">
                일부 PubMed 조회가 지연되어 누락된 결과가 있을 수 있습니다. 수집된 정보만
                표시합니다.
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {guideResponse.results.map((result) => (
                <GuideCategoryCard key={result.category} result={result} />
              ))}
            </div>

            <div className="rounded border border-border bg-muted/40 p-2 text-center text-[11px] text-muted-foreground">
              {guideResponse.disclaimer}
            </div>

            <button
              onClick={handleGuideSearch}
              className="text-[12px] font-semibold text-primary hover:underline"
            >
              ↻ 다시 검색
            </button>
          </div>
        )}
      </Card>
    </div>
  );
}

function Card({
  title,
  icon,
  className = "",
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`rounded-lg border border-border bg-card p-4 ${className}`}>
      <div className="mb-2 flex items-center gap-1.5">
        {icon && <span className="text-primary">{icon}</span>}
        <h2 className="text-[15px] font-bold">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between border-b border-border/60 pb-1">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="font-semibold text-foreground">{v}</dd>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return <p className="py-8 text-center text-[13px] text-muted-foreground">{text}</p>;
}

const GUIDE_CATEGORY_META: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  diet: { icon: <Utensils className="h-4 w-4" />, color: "text-[#059669]", bg: "bg-[#ECFDF5]" },
  lifestyle: {
    icon: <HeartPulse className="h-4 w-4" />,
    color: "text-[#2563EB]",
    bg: "bg-[#EFF6FF]",
  },
  drug_therapy: {
    icon: <Syringe className="h-4 w-4" />,
    color: "text-[#D97706]",
    bg: "bg-[#FFFBEB]",
  },
  surgery: {
    icon: <Stethoscope className="h-4 w-4" />,
    color: "text-[#DC2626]",
    bg: "bg-[#FEF2F2]",
  },
};

function GuideCategoryCard({ result }: { result: LiteratureCategoryResult }) {
  const meta = GUIDE_CATEGORY_META[result.category] ?? GUIDE_CATEGORY_META.diet;
  const visiblePapers = getVisiblePatientGuidePapers(result.papers);
  const topPapers = visiblePapers.slice(0, 3);
  const topRecommendations = result.recommendations.slice(0, 4);
  const primaryDirection = result.managementDirection || result.overallSummary;
  const evidenceSummary = result.managementDirection ? result.overallSummary : "";

  return (
    <div className={`rounded-lg border border-border p-4 ${meta.bg}`}>
      <div className="flex items-center gap-2">
        <span className={meta.color}>{meta.icon}</span>
        <h3 className="text-[14px] font-bold">
          {CATEGORY_LABELS[result.category] ?? result.category}
        </h3>
        <span className="ml-auto rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold tabular">
          {result.totalFound.toLocaleString()}편 발견 · {visiblePapers.length}편 분석
        </span>
      </div>

      {/* AI 종합 요약 및 권고 */}
      {(primaryDirection || topRecommendations.length > 0) && (
        <div className="mt-3 rounded-md bg-white/90 p-3 shadow-sm border border-white">
          <div className="flex items-center gap-1.5 mb-2">
            <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />
            <span className="text-[11px] font-bold text-[#7C3AED]">치료·관리 방향</span>
          </div>
          {primaryDirection && (
            <p className="text-[12px] font-medium leading-relaxed text-foreground mb-2">
              {primaryDirection}
            </p>
          )}
          {evidenceSummary && (
            <p className="mb-2 rounded border border-border/60 bg-muted/30 p-2 text-[11px] leading-relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">근거 요약: </span>
              {evidenceSummary}
            </p>
          )}
          {topRecommendations.length > 0 && (
            <ul className="space-y-1 mt-2">
              <li className="text-[11px] font-semibold text-foreground">
                다음 진료에서 확인할 항목
              </li>
              {topRecommendations.map((rec, i) => (
                <li
                  key={i}
                  className="flex gap-1.5 text-[11px] text-muted-foreground leading-relaxed"
                >
                  <span className="text-[#8B5CF6] font-bold">-</span>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {topPapers.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {topPapers.map((paper, i) => {
            const interpretation = getPaperGuideInterpretation(paper);

            return (
              <li
                key={paper.pmid ?? paper.semanticScholarId ?? i}
                className="rounded-md bg-white/70 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <p className="text-[12px] font-semibold leading-snug">
                      {getPaperDisplayTitle(paper)}
                    </p>
                    {paper.translatedTitle && (
                      <p className="mt-0.5 line-clamp-1 text-[10px] leading-snug text-muted-foreground">
                        원제: {paper.title}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${meta.bg} ${meta.color}`}
                  >
                    {EVIDENCE_LEVEL_LABELS[paper.evidenceLevel] ?? "미분류"}
                  </span>
                </div>

                {/* 논문별 AI 해석 */}
                {interpretation.hasInterpretation && (
                  <div className="mt-2 space-y-2 border-l-2 border-[#8B5CF6]/30 pl-2">
                    {interpretation.summary && (
                      <p className="text-[11px] font-medium text-foreground">
                        <span className="text-[#7C3AED] mr-1">AI 해석:</span>
                        {interpretation.summary}
                      </p>
                    )}
                    {interpretation.keyFindings.length > 0 && (
                      <ul className="space-y-0.5">
                        {interpretation.keyFindings.map((finding, idx) => (
                          <li
                            key={idx}
                            className="text-[11px] text-muted-foreground leading-relaxed flex gap-1"
                          >
                            <span className="text-[#8B5CF6]">-</span> {finding}
                          </li>
                        ))}
                      </ul>
                    )}
                    {interpretation.applicability && (
                      <p className="text-[11px] text-muted-foreground mt-1">
                        <span className="font-semibold text-foreground/80">환자에게 주는 의미:</span>{" "}
                        {interpretation.applicability}
                      </p>
                    )}
                  </div>
                )}

                <div className="mt-2 flex gap-2 text-[10px] text-muted-foreground items-center">
                  {paper.year && <span>{paper.year}</span>}
                  {paper.journal && <span className="truncate max-w-[150px]">· {paper.journal}</span>}
                  {paper.sourceUrl && (
                    <a
                      href={paper.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-auto text-primary hover:underline flex items-center gap-1"
                    >
                      원문 <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 text-[12px] text-muted-foreground">
          해당 카테고리에서 검색된 논문이 없습니다.
        </p>
      )}
    </div>
  );
}

function CohortStatsSection({
  analysis,
  patient,
}: {
  analysis: ReturnType<typeof PatientRoute.useLoaderData>["analysis"];
  patient: ReturnType<typeof PatientRoute.useLoaderData>["patient"];
}) {
  const nccStats = analysis.nccLiverDiagnosisStats;
  const genderAgeStats = analysis.hiraDiseaseStats?.genderAge ?? [];
  const hasAnyData = nccStats.length > 0 || genderAgeStats.length > 0;

  if (!hasAnyData) {
    return (
      <Card className="col-span-12" title="유사 환자군 통계" icon={<Users className="h-4 w-4" />}>
        <EmptyState text="표시할 유사 환자군 통계가 없습니다. 분석을 실행하면 NCC·HIRA 데이터가 표시됩니다." />
      </Card>
    );
  }

  return (
    <Card className="col-span-12" title="유사 환자군 통계" icon={<Users className="h-4 w-4" />}>
      <p className="mb-3 text-[12px] text-muted-foreground">
        국립암센터(NCC) 및 건강보험심사평가원(HIRA) 공공데이터 기반 유사 환자군 통계입니다.
      </p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* NCC 간암 진단 통계 */}
        {nccStats.length > 0 && (
          <div className="rounded-lg border border-border bg-muted/30 p-3">
            <h4 className="mb-2 flex items-center gap-1.5 text-[13px] font-bold">
              <SourceBadge source="NCC" />
              간암 세부진단 통계
            </h4>
            <table className="w-full text-[12px]">
              <thead className="text-muted-foreground">
                <tr className="text-left">
                  <th className="py-1">진단코드</th>
                  <th>연령</th>
                  <th>성별</th>
                  <th className="text-right">환자수</th>
                  <th className="text-right">전체 표본</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {nccStats.slice(0, 5).map((row: Record<string, unknown>, i: number) => (
                  <tr key={i} className="border-t border-border/60">
                    <td className="py-1 font-mono">{String(row.statsTrgtNm ?? "-")}</td>
                    <td>{String(row.ptAge ?? "-")}</td>
                    <td>{String(row.ptSexCd ?? "-")}</td>
                    <td className="text-right font-semibold">
                      {Number(row.ptCntNmvl ?? 0).toLocaleString()}
                    </td>
                    <td className="text-right">
                      {Number(row.wholPtCntDnmvl ?? 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* HIRA 질병 성별/연령 통계 */}
        {genderAgeStats.length > 0 && (
          <div className="rounded-lg border border-border bg-muted/30 p-3">
            <h4 className="mb-2 flex items-center gap-1.5 text-[13px] font-bold">
              <SourceBadge source="HIRA" />
              질병 성별·연령 통계
            </h4>
            <table className="w-full text-[12px]">
              <thead className="text-muted-foreground">
                <tr className="text-left">
                  <th className="py-1">질병코드</th>
                  <th>성별</th>
                  <th>연령대</th>
                  <th className="text-right">환자수</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {genderAgeStats.slice(0, 6).map((row: Record<string, unknown>, i: number) => (
                  <tr key={i} className="border-t border-border/60">
                    <td className="py-1 font-mono">{String(row.sickCd ?? "-")}</td>
                    <td>{String(row.sex ?? "-")}</td>
                    <td>{String(row.age ?? "-")}</td>
                    <td className="text-right font-semibold">
                      {Number(row.ptntCnt ?? 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <SafetyNotice compact />
    </Card>
  );
}
