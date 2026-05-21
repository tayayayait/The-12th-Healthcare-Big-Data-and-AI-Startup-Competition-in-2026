import { cn } from "@/lib/utils";
import type { AnalysisStatus, RiskLevel } from "@/lib/sample-patients";
import { RISK_LABEL, STATUS_LABEL } from "@/lib/sample-patients";

const TONE = {
  success: "bg-[#D1FAE5] text-[#047857]",
  warning: "bg-[#FEF3C7] text-[#B45309]",
  danger: "bg-[#FEE2E2] text-[#B91C1C]",
  info: "bg-[#DBEAFE] text-[#1D4ED8]",
  neutral: "bg-[#E2E8F0] text-[#475569]",
} as const;

type Tone = keyof typeof TONE;

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex min-h-[22px] items-center whitespace-nowrap rounded-full px-2 text-[12px] font-semibold",
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const STATUS_TONE: Record<AnalysisStatus, Tone> = {
  draft: "neutral",
  structuring: "info",
  structured: "warning",
  analyzing: "info",
  partial_success: "warning",
  completed: "success",
  failed: "danger",
};

export function StatusBadge({ status }: { status: AnalysisStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;
}

const RISK_TONE: Record<RiskLevel, Tone> = {
  low: "success",
  moderate: "warning",
  high: "danger",
  unknown: "neutral",
};

export function RiskBadge({ level }: { level: RiskLevel }) {
  return <Badge tone={RISK_TONE[level]}>{RISK_LABEL[level]}</Badge>;
}

export function SourceBadge({ source }: { source: string }) {
  return (
    <span className="inline-flex h-[20px] items-center rounded border border-border bg-muted px-1.5 text-[11px] font-semibold text-muted-foreground">
      {source}
    </span>
  );
}

/* ── 임상시험 모집 상태 (한국어) ─────────────── */

export type TrialRecruitmentStatus =
  | "Recruiting"
  | "Not yet recruiting"
  | "Active"
  | "Active, not recruiting"
  | "Completed"
  | "Unknown";

const TRIAL_STATUS_KO: Record<TrialRecruitmentStatus, string> = {
  Recruiting: "모집 중",
  "Not yet recruiting": "모집 예정",
  Active: "진행 중",
  "Active, not recruiting": "진행 중 (모집 종료)",
  Completed: "완료",
  Unknown: "미확인",
};

const TRIAL_STATUS_TONE: Record<TrialRecruitmentStatus, Tone> = {
  Recruiting: "success",
  "Not yet recruiting": "info",
  Active: "info",
  "Active, not recruiting": "warning",
  Completed: "neutral",
  Unknown: "neutral",
};

export function TrialStatusBadge({ status }: { status: TrialRecruitmentStatus }) {
  const label = TRIAL_STATUS_KO[status] ?? status;
  const tone = TRIAL_STATUS_TONE[status] ?? "neutral";
  return <Badge tone={tone}>{label}</Badge>;
}

export function MatchScoreBar({ score }: { score: number }) {
  const clampedScore = Math.max(0, Math.min(100, score));
  const color =
    clampedScore >= 80 ? "bg-[#059669]" : clampedScore >= 50 ? "bg-[#D97706]" : "bg-[#94A3B8]";

  return (
    <div className="flex items-center gap-2">
      <span className="whitespace-nowrap text-[11px] font-bold tabular text-foreground">
        후보점수 {clampedScore}점
      </span>
      <div className="relative h-[6px] flex-1 overflow-hidden rounded-full bg-border">
        <div
          className={`absolute inset-y-0 left-0 rounded-full transition-all ${color}`}
          style={{ width: `${clampedScore}%` }}
        />
      </div>
    </div>
  );
}
