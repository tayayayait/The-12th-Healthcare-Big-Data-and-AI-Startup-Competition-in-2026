import type { FullReportData } from "../../features/reports/reportDataAssembler";
import { Pill } from "lucide-react";
import { ReportSection } from "./ReportSection";
import { SourceBadge } from "../status-badge";

interface ReportDrugInfoProps {
  data: FullReportData;
}

const textValue = (value: unknown, fallback = "확실한 정보 없음") =>
  typeof value === "string" && value.trim() ? value : fallback;

export function ReportDrugInfo({ data }: ReportDrugInfoProps) {
  const { analysis, patient } = data;
  const primaryIngredient = analysis.hiraDrugIngredients?.[0];
  
  return (
    <ReportSection id="sec-drug-info" title="4. 항암제 성분·약효 정보" icon={<Pill className="h-5 w-5" />}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <h4 className="text-[13px] font-bold mb-3 print:text-black flex items-center gap-2">
            기본 성분 정보
            <div className="print:hidden"><SourceBadge source="HIRA" /></div>
          </h4>
          <table className="w-full text-[12px] border-collapse">
            <tbody>
              <tr className="border-b border-border/60 print:border-gray-300">
                <th className="py-2 text-left text-muted-foreground print:text-gray-700 w-[120px] font-medium">일반명 (성분)</th>
                <td className="py-2 text-right font-semibold print:text-black">{textValue(primaryIngredient?.gnlNm, patient.treatmentDrug)}</td>
              </tr>
              <tr className="border-b border-border/60 print:border-gray-300">
                <th className="py-2 text-left text-muted-foreground print:text-gray-700 font-medium">약효분류</th>
                <td className="py-2 text-right font-semibold print:text-black">{textValue(primaryIngredient?.divNm)}</td>
              </tr>
              <tr className="border-b border-border/60 print:border-gray-300">
                <th className="py-2 text-left text-muted-foreground print:text-gray-700 font-medium">제형 / 투여경로</th>
                <td className="py-2 text-right font-semibold print:text-black">
                  {primaryIngredient ? `${textValue(primaryIngredient?.fomnTpNm)} / ${textValue(primaryIngredient?.injcPthNm)}` : "확실한 정보 없음"}
                </td>
              </tr>
              <tr className="border-b border-border/60 print:border-gray-300">
                <th className="py-2 text-left text-muted-foreground print:text-gray-700 font-medium">단위 함량</th>
                <td className="py-2 text-right font-semibold print:text-black">
                  {primaryIngredient ? `${textValue(primaryIngredient?.iqtyTxt)} ${textValue(primaryIngredient?.unit, "")}`.trim() : "확실한 정보 없음"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        
        <div>
          <h4 className="text-[13px] font-bold mb-3 print:text-black flex items-center gap-2">
            표준 의약품 코드
            <div className="print:hidden"><SourceBadge source="RxNorm" /></div>
          </h4>
          <table className="w-full text-[12px] border-collapse">
            <tbody>
              <tr className="border-b border-border/60 print:border-gray-300">
                <th className="py-2 text-left text-muted-foreground print:text-gray-700 w-[120px] font-medium">RxCUI</th>
                <td className="py-2 text-right font-mono font-semibold print:text-black">{analysis.rxnorm.rxcuis[0] ?? patient.treatmentDrugRx}</td>
              </tr>
              
              {analysis.rxnorm.relatedConcepts && analysis.rxnorm.relatedConcepts.length > 0 && (
                <tr className="border-b border-border/60 print:border-gray-300">
                  <th className="py-2 text-left text-muted-foreground print:text-gray-700 font-medium align-top">관련 브랜드명</th>
                  <td className="py-2 text-right font-semibold print:text-black">
                    <ul className="flex flex-col gap-1 items-end">
                      {analysis.rxnorm.relatedConcepts.slice(0, 3).map((concept, idx) => (
                        <li key={idx}>{(concept.name as string) ?? "알 수 없음"}</li>
                      ))}
                    </ul>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      
      {/* 인쇄 모드에서만 보이는 출처 텍스트 */}
      <div className="hidden print:block mt-4 text-[10px] text-gray-500 text-right">
        출처: 건강보험심사평가원 의약품성분약효정보, 미국 국립의학도서관 RxNorm
      </div>
    </ReportSection>
  );
}
