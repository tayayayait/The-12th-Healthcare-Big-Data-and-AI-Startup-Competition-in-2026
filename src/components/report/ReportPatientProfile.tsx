import type { FullReportData } from "../../features/reports/reportDataAssembler";
import { User } from "lucide-react";
import { ReportSection } from "./ReportSection";

interface ReportPatientProfileProps {
  data: FullReportData;
}

export function ReportPatientProfile({ data }: ReportPatientProfileProps) {
  const { patient } = data;
  
  return (
    <ReportSection id="sec-patient-profile" title="1. 환자 프로필 요약" icon={<User className="h-5 w-5" />}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground print:text-black">환자 ID</div>
          <div className="text-[14px] font-semibold font-mono text-primary print:text-black">{patient.id}</div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground print:text-black">암종 / 병기</div>
          <div className="text-[14px] font-semibold print:text-black">{patient.cancerType} {patient.stage}기</div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground print:text-black">성별 / 나이</div>
          <div className="text-[14px] font-semibold print:text-black">
            {patient.sex === "M" ? "남" : patient.sex === "F" ? "여" : "미상"} / {patient.age}세
          </div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground print:text-black">주요 항암제</div>
          <div className="text-[14px] font-semibold print:text-black">{patient.treatmentDrug}</div>
        </div>
      </div>
      
      {patient.sourceText && (
        <div className="mt-4 pt-4 border-t border-border/60">
          <div className="text-[11px] font-semibold text-muted-foreground mb-1.5 print:text-black">입력 정보 (원문)</div>
          <div className="bg-muted/30 p-3 rounded text-[12px] whitespace-pre-wrap leading-relaxed text-foreground print:bg-gray-50 print:border print:border-gray-200">
            {patient.sourceText}
          </div>
        </div>
      )}
      
      <div className="mt-4 text-[11px] text-muted-foreground text-right print:mt-2">
        최근 분석 일시: {patient.lastAnalyzedAt}
      </div>
    </ReportSection>
  );
}
