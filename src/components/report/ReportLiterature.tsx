import type { FullReportData } from "../../features/reports/reportDataAssembler";
import { BookOpen, ExternalLink, Sparkles, Utensils, HeartPulse, Syringe, Stethoscope } from "lucide-react";
import { ReportSection } from "./ReportSection";
import { CATEGORY_LABELS, EVIDENCE_LEVEL_LABELS } from "../../features/literature/literatureSchemas";
import {
  getPaperDisplayTitle,
  getPaperGuideInterpretation,
} from "../../features/literature/literatureDisplay";
import { getVisiblePatientGuidePapers } from "../../features/literature/literatureVisibility";

interface ReportLiteratureProps {
  data: FullReportData;
}

const GUIDE_CATEGORY_META: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  diet: { icon: <Utensils className="h-4 w-4" />, color: "text-[#059669]", bg: "bg-[#ECFDF5]" },
  lifestyle: { icon: <HeartPulse className="h-4 w-4" />, color: "text-[#2563EB]", bg: "bg-[#EFF6FF]" },
  drug_therapy: { icon: <Syringe className="h-4 w-4" />, color: "text-[#D97706]", bg: "bg-[#FFFBEB]" },
  surgery: { icon: <Stethoscope className="h-4 w-4" />, color: "text-[#DC2626]", bg: "bg-[#FEF2F2]" },
};

export function ReportLiterature({ data }: ReportLiteratureProps) {
  const { literature, hasLiterature } = data;
  
  if (!hasLiterature || !literature) {
    return null; // 논문 결과가 없으면 리포트에서 섹션 자체를 숨김
  }
  
  return (
    <ReportSection id="sec-literature" title="8. 최신 의학 논문 근거 (PubMed)" icon={<BookOpen className="h-5 w-5" />}>
      <p className="mb-4 text-[12px] text-muted-foreground print:text-black">
        환자의 상태({data.patient.cancerType}, {data.patient.treatmentDrug})를 바탕으로 검색된 관련 분야 주요 논문과 생활 관리 권고사항입니다.
      </p>
      
      <div className="space-y-6">
        {literature.results.filter(r => getVisiblePatientGuidePapers(r.papers).length > 0).map((result) => {
          const meta = GUIDE_CATEGORY_META[result.category] ?? GUIDE_CATEGORY_META.diet;
          const topPapers = getVisiblePatientGuidePapers(result.papers).slice(0, 3);
          const primaryDirection = result.managementDirection || result.overallSummary;
          
          return (
            <div key={result.category} className="print:break-inside-avoid">
              <h4 className="flex items-center gap-2 text-[14px] font-bold mb-3 print:text-black">
                <span className={meta.color}>{meta.icon}</span>
                {CATEGORY_LABELS[result.category] ?? result.category} 분야
              </h4>
              
              {/* 분야별 AI 요약 */}
              {(primaryDirection || result.recommendations.length > 0) && (
                <div className={`mb-4 rounded-md p-3.5 border ${meta.bg.replace('bg-', 'border-').replace('50', '200')} ${meta.bg} print:bg-gray-50 print:border-gray-200`}>
                  <div className="flex items-center gap-1.5 mb-2">
                    <Sparkles className={`h-4 w-4 ${meta.color} print:text-black`} />
                    <span className={`text-[12px] font-bold ${meta.color} print:text-black`}>관리 방향 및 권고</span>
                  </div>
                  
                  {primaryDirection && (
                    <p className="text-[13px] leading-relaxed text-foreground print:text-black mb-3">
                      {primaryDirection}
                    </p>
                  )}
                  
                  {result.recommendations.length > 0 && (
                    <ul className="space-y-1.5 mt-2 bg-white/60 p-2.5 rounded print:bg-transparent print:p-0">
                      {result.recommendations.slice(0, 3).map((rec, idx) => (
                        <li key={idx} className="flex gap-2 text-[12px] text-foreground print:text-black">
                          <span className={`font-bold ${meta.color} print:text-black`}>•</span>
                          <span className="leading-relaxed">{rec}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              
              {/* 상위 논문 3건 */}
              <div className="pl-2 border-l-2 border-border print:border-gray-300 space-y-4 ml-2">
                {topPapers.map((paper, idx) => {
                  const interpretation = getPaperGuideInterpretation(paper);

                  return (
                    <div key={idx} className="relative">
                      <div className="absolute -left-[11px] top-1 h-5 w-5 rounded-full bg-background border-2 border-border flex items-center justify-center text-[10px] font-bold text-muted-foreground print:border-gray-300 print:text-black">
                        {idx + 1}
                      </div>
                      <div className="pl-4">
                        <div className="flex flex-wrap items-start justify-between gap-2 mb-1">
                          <h5 className="text-[13px] font-semibold flex-1 leading-snug print:text-black">
                            {getPaperDisplayTitle(paper)}
                          </h5>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${meta.bg} ${meta.color} print:border print:border-gray-300 print:bg-white print:text-black`}>
                            {EVIDENCE_LEVEL_LABELS[paper.evidenceLevel] ?? "미분류"}
                          </span>
                        </div>
                        
                        {paper.translatedTitle && (
                          <p className="text-[11px] text-muted-foreground mb-2 leading-snug print:text-gray-600">
                            {paper.title} ({paper.year}{paper.journal ? `, ${paper.journal}` : ''})
                          </p>
                        )}
                        
                        {interpretation.hasInterpretation && (
                          <div className="text-[12px] text-foreground leading-relaxed mt-2 space-y-1.5 print:text-black">
                            {interpretation.keyFindings.length > 0 ? (
                              <div className="flex gap-2">
                                <span className="font-semibold shrink-0 text-muted-foreground print:text-gray-700">핵심 근거:</span>
                                <span>{interpretation.keyFindings[0]}</span>
                              </div>
                            ) : interpretation.summary ? (
                              <div className="flex gap-2">
                                <span className="font-semibold shrink-0 text-muted-foreground print:text-gray-700">AI 해석:</span>
                                <span>{interpretation.summary}</span>
                              </div>
                            ) : null}
                            
                            {interpretation.applicability && (
                              <div className="flex gap-2">
                                <span className="font-semibold shrink-0 text-muted-foreground print:text-gray-700">환자에게 주는 의미:</span>
                                <span>{interpretation.applicability}</span>
                              </div>
                            )}
                          </div>
                        )}
                        
                        {paper.sourceUrl && (
                          <div className="mt-2 text-right print:hidden">
                            <a 
                              href={paper.sourceUrl} 
                              target="_blank" 
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                            >
                              원문 보기 <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </ReportSection>
  );
}
