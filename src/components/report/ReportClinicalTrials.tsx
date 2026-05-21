import type { FullReportData } from "../../features/reports/reportDataAssembler";
import { FlaskConical, ExternalLink, Sparkles } from "lucide-react";
import { ReportSection } from "./ReportSection";
import { TrialStatusBadge, MatchScoreBar } from "../status-badge";

interface ReportClinicalTrialsProps {
  data: FullReportData;
}

const formatTrialCountry = (country?: string) => {
  if (!country) return "국가 미확인";
  if (country === "Korea, Republic of" || country === "Republic of Korea" || country === "South Korea") return "한국";
  if (country === "United States") return "미국";
  return country;
};

export function ReportClinicalTrials({ data }: ReportClinicalTrialsProps) {
  const { analysis, hasTrials } = data;
  
  if (!hasTrials) {
    return (
      <ReportSection id="sec-trials" title="7. 임상시험 후보" icon={<FlaskConical className="h-5 w-5" />}>
        <p className="py-6 text-center text-[13px] text-muted-foreground print:text-black">
          검색된 임상시험 후보가 없습니다.
        </p>
      </ReportSection>
    );
  }
  
  const trials = analysis.trialCandidates.slice(0, 3);
  
  return (
    <ReportSection id="sec-trials" title="7. 임상시험 후보" icon={<FlaskConical className="h-5 w-5" />}>
      <p className="mb-4 text-[12px] text-muted-foreground print:text-black print:mb-2">
        해당 환자의 암종·약물을 기준으로 ClinicalTrials.gov에서 탐색한 상위 {trials.length}건의 임상시험 후보입니다.
      </p>
      
      <div className="space-y-4">
        {trials.map((trial, idx) => {
          const title = trial.summaryKo || trial.title;
          const isKoreanTitle = Boolean(trial.summaryKo);
          const phaseLabel = trial.phases && trial.phases.length > 0 ? trial.phases.join(", ") : "임상 단계 미확인";
          const facility = trial.locations?.[0]?.facility ?? "기관 미확인";
          const country = formatTrialCountry(trial.locations?.[0]?.country);
          
          return (
            <div key={trial.nctId} className="border border-border rounded-lg p-4 bg-card print:border-gray-300 print:bg-white print:break-inside-avoid">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <a
                    href={`https://clinicaltrials.gov/study/${trial.nctId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[12px] font-bold text-primary hover:underline print:text-black print:no-underline"
                  >
                    {trial.nctId}
                    <ExternalLink className="h-3 w-3 print:hidden" />
                  </a>
                  <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-[11px] text-muted-foreground print:text-gray-700">
                    <span>{phaseLabel}</span>
                    <span>·</span>
                    <span>{facility} ({country})</span>
                  </div>
                </div>
                
                <div className="flex flex-col items-end gap-1.5 min-w-[100px]">
                  <TrialStatusBadge status={trial.status} />
                  <div className="w-full">
                    <MatchScoreBar score={trial.matchScore} />
                  </div>
                </div>
              </div>
              
              <h5 className="text-[14px] font-bold mt-2 leading-snug print:text-black">
                {title}
              </h5>
              
              {isKoreanTitle && (
                <p className="text-[11px] text-muted-foreground mt-1 mb-2 line-clamp-1 print:line-clamp-none print:text-gray-700">
                  원제: {trial.title}
                </p>
              )}
              
              {/* AI 링크 요약 */}
              {(trial.summaryKo || trial.recommendationRationale) && (
                <div className="mt-3 rounded-md bg-[#F5F3FF]/40 border border-[#EDE9FE] p-3 print:bg-gray-50 print:border-gray-200">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6] print:text-black" />
                    <span className="text-[11px] font-bold text-[#7C3AED] print:text-black">AI 검토 의견</span>
                  </div>
                  {trial.recommendationRationale && (
                    <p className="text-[12px] leading-relaxed text-foreground print:text-black">
                      {trial.recommendationRationale}
                    </p>
                  )}
                </div>
              )}
              
              {/* 연구 결과 요약 */}
              {(trial.resultSummaryKo || trial.resultDetailKo) && (
                <div className="mt-2 rounded-md bg-[#F0FDF4]/40 border border-[#DCFCE7] p-3 print:bg-gray-50 print:border-gray-200">
                  <div className="text-[11px] font-bold text-[#047857] mb-1.5 print:text-black">연구 결과 요약</div>
                  <p className="text-[12px] leading-relaxed text-foreground print:text-black">
                    {trial.resultSummaryKo || trial.resultDetailKo}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
      
      <div className="mt-3 text-[10px] text-muted-foreground text-right print:mt-2 print:text-gray-500">
        실제 참여 가능 여부와 세부 기준은 ClinicalTrials.gov 원문 및 담당 의료진 확인이 필요합니다.
      </div>
    </ReportSection>
  );
}
