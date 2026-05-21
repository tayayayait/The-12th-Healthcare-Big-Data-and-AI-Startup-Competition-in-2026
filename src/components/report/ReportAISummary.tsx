import type { FullReportData } from "../../features/reports/reportDataAssembler";
import { Sparkles } from "lucide-react";
import { ReportSection } from "./ReportSection";
import { SourceBadge } from "../status-badge";

interface ReportAISummaryProps {
  data: FullReportData;
}

export function ReportAISummary({ data }: ReportAISummaryProps) {
  const { report } = data;
  
  if (!report.summary || report.summary.length === 0) {
    return null;
  }
  
  return (
    <ReportSection 
      id="sec-ai-summary" 
      title="2. AI 종합 소견 (요약)" 
      icon={<Sparkles className="h-5 w-5" />}
      className="border-[#8B5CF6]/30 bg-[#F5F3FF]/30 print:border-[#8B5CF6] print:bg-white"
    >
      <div className="space-y-3">
        {report.summary.map((text, idx) => (
          <p key={idx} className="text-[13px] leading-relaxed text-foreground print:text-black">
            {text}
          </p>
        ))}
      </div>
      
      {report.recommendedNextChecks && report.recommendedNextChecks.length > 0 && (
        <div className="mt-4 pt-3 border-t border-[#8B5CF6]/20">
          <h4 className="text-[12px] font-bold text-[#7C3AED] mb-2 print:text-black">주요 확인 필요 항목</h4>
          <ul className="space-y-1.5">
            {report.recommendedNextChecks.map((check, idx) => (
              <li key={idx} className="flex gap-2 text-[12px] text-muted-foreground print:text-gray-800">
                <span className="text-[#8B5CF6] font-bold">-</span>
                <span className="leading-relaxed">{check}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      
      {report.sourceIds && report.sourceIds.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5 items-center">
          <span className="text-[11px] text-muted-foreground mr-1 print:text-black">참고 출처:</span>
          {report.sourceIds.map((source, idx) => (
            <SourceBadge key={idx} source={source as any} />
          ))}
        </div>
      )}
      
      <div className="mt-3 text-[10px] text-muted-foreground bg-white/50 p-2 rounded print:bg-gray-50 print:border print:border-gray-200">
        AI 요약은 수집된 공공데이터를 기반으로 생성된 참고용 문서입니다. 임상적 진단이나 의사결정을 대체할 수 없습니다.
      </div>
    </ReportSection>
  );
}
