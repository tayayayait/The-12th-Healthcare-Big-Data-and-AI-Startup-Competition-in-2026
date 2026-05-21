import { AlertTriangle } from "lucide-react";
import { SAFETY_NOTICE } from "@/lib/sample-patients";

export function SafetyNotice({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <p className="text-[12px] leading-relaxed text-muted-foreground">
        샘플 모델 기반 시연용입니다. 임상 검증 예측값이 아닙니다.
      </p>
    );
  }
  return (
    <div
      role="note"
      className="flex gap-2 rounded-md border border-border bg-muted/60 p-3 text-[12px] leading-relaxed text-secondary-foreground"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
      <p className="whitespace-pre-line">{SAFETY_NOTICE}</p>
    </div>
  );
}
