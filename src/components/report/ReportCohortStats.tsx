import type { FullReportData } from "../../features/reports/reportDataAssembler";
import { Users } from "lucide-react";
import { ReportSection } from "./ReportSection";
import { SourceBadge } from "../status-badge";

interface ReportCohortStatsProps {
  data: FullReportData;
}

export function ReportCohortStats({ data }: ReportCohortStatsProps) {
  const { analysis, hasCohortStats } = data;
  
  if (!hasCohortStats) {
    return (
      <ReportSection id="sec-cohort" title="6. 유사 환자군 통계" icon={<Users className="h-5 w-5" />}>
        <p className="py-6 text-center text-[13px] text-muted-foreground print:text-black">
          표시할 유사 환자군 통계가 없습니다.
        </p>
      </ReportSection>
    );
  }
  
  const nccStats = analysis.nccLiverDiagnosisStats;
  const genderAgeStats = analysis.hiraDiseaseStats?.genderAge ?? [];
  
  return (
    <ReportSection id="sec-cohort" title="6. 유사 환자군 통계" icon={<Users className="h-5 w-5" />}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-1 print:gap-4">
        
        {nccStats.length > 0 && (
          <div>
            <h4 className="mb-3 flex items-center gap-1.5 text-[13px] font-bold print:text-black">
              <div className="print:hidden"><SourceBadge source="NCC" /></div>
              간암 세부진단 통계 (NCC)
            </h4>
            <table className="w-full text-[12px] border-collapse print:border-t-2 print:border-gray-800">
              <thead className="text-muted-foreground bg-muted/20 print:bg-gray-100 print:text-black font-semibold">
                <tr className="text-left border-y border-border print:border-gray-300">
                  <th className="p-2 font-medium">진단코드</th>
                  <th className="p-2 font-medium">연령</th>
                  <th className="p-2 font-medium">성별</th>
                  <th className="p-2 text-right font-medium">환자수</th>
                  <th className="p-2 text-right font-medium">전체 표본</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {nccStats.slice(0, 5).map((row: Record<string, unknown>, i: number) => (
                  <tr key={i} className="border-b border-border/60 print:border-gray-300">
                    <td className="p-2 font-mono print:text-black">{String(row.statsTrgtNm ?? "-")}</td>
                    <td className="p-2 print:text-black">{String(row.ptAge ?? "-")}</td>
                    <td className="p-2 print:text-black">{String(row.ptSexCd ?? "-")}</td>
                    <td className="p-2 text-right font-semibold print:text-black">
                      {Number(row.ptCntNmvl ?? 0).toLocaleString()}
                    </td>
                    <td className="p-2 text-right print:text-black text-muted-foreground">
                      {Number(row.wholPtCntDnmvl ?? 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        
        {genderAgeStats.length > 0 && (
          <div>
            <h4 className="mb-3 flex items-center gap-1.5 text-[13px] font-bold print:text-black">
              <div className="print:hidden"><SourceBadge source="HIRA" /></div>
              질병 성별·연령 통계 (HIRA)
            </h4>
            <table className="w-full text-[12px] border-collapse print:border-t-2 print:border-gray-800">
              <thead className="text-muted-foreground bg-muted/20 print:bg-gray-100 print:text-black font-semibold">
                <tr className="text-left border-y border-border print:border-gray-300">
                  <th className="p-2 font-medium">질병코드</th>
                  <th className="p-2 font-medium">성별</th>
                  <th className="p-2 font-medium">연령대</th>
                  <th className="p-2 text-right font-medium">환자수</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {genderAgeStats.slice(0, 5).map((row: Record<string, unknown>, i: number) => (
                  <tr key={i} className="border-b border-border/60 print:border-gray-300">
                    <td className="p-2 font-mono print:text-black">{String(row.sickCd ?? "-")}</td>
                    <td className="p-2 print:text-black">{String(row.sex ?? "-")}</td>
                    <td className="p-2 print:text-black">{String(row.age ?? "-")}</td>
                    <td className="p-2 text-right font-semibold print:text-black">
                      {Number(row.ptntCnt ?? 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        
      </div>
      
      <div className="mt-4 text-[11px] text-muted-foreground bg-muted/20 p-2 rounded print:bg-white print:border-none print:p-0 print:text-[10px] print:text-gray-500">
        위 통계는 건강보험심사평가원(HIRA) 및 국립암센터(NCC) 공공데이터에 기반한 집계 자료이며, 환자 단위 예후 근거가 아닙니다.
      </div>
    </ReportSection>
  );
}
