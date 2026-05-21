import type { FullReportData } from "../../features/reports/reportDataAssembler";
import { Info, ShieldAlert, Server } from "lucide-react";
import { SAFETY_NOTICE } from "../../lib/sample-patients";

interface ReportAppendixProps {
  data: FullReportData;
}

export function ReportAppendix({ data }: ReportAppendixProps) {
  const { report, analysis } = data;
  
  return (
    <div className="mt-8 space-y-6 pt-6 border-t-2 border-border print:border-gray-400 print:mt-12 print:pt-8 print:break-before-page">
      <h3 className="text-[18px] font-bold text-foreground print:text-black">부록</h3>
      
      {/* 부록 A: 근거 한계 */}
      <section className="print:break-inside-avoid">
        <h4 className="flex items-center gap-2 text-[14px] font-bold mb-3 text-muted-foreground print:text-black">
          <Info className="h-4 w-4" />
          A. 데이터 출처 및 한계점
        </h4>
        <ul className="list-disc pl-5 space-y-2 text-[12px] text-muted-foreground print:text-gray-800">
          {report.evidenceTable.map((row, idx) => (
            <li key={idx} className="leading-relaxed">
              <span className="font-semibold text-foreground print:text-black">[{row.source}]</span> {row.claim}
              <br />
              <span className="text-[11px] text-muted-foreground/80 print:text-gray-600">→ 한계: {row.limitation}</span>
            </li>
          ))}
          {report.limitations.map((limitation, idx) => (
            <li key={`lim-${idx}`} className="leading-relaxed">{limitation}</li>
          ))}
        </ul>
      </section>
      
      {/* 부록 B: API 연동 상태 */}
      <section className="print:break-inside-avoid">
        <h4 className="flex items-center gap-2 text-[14px] font-bold mb-3 text-muted-foreground print:text-black">
          <Server className="h-4 w-4" />
          B. 공공데이터 연동 상태
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] border-collapse print:border print:border-gray-300">
            <thead>
              <tr className="bg-muted/30 print:bg-gray-100">
                <th className="p-2 text-left border-b border-border print:border-gray-300">API 명칭</th>
                <th className="p-2 text-center border-b border-border print:border-gray-300">상태</th>
                <th className="p-2 text-right border-b border-border print:border-gray-300">응답코드</th>
                <th className="p-2 text-right border-b border-border print:border-gray-300">소요시간</th>
              </tr>
            </thead>
            <tbody>
              {analysis.apiStatuses.map((api, idx) => (
                <tr key={idx} className="border-b border-border/40 last:border-0 print:border-gray-300">
                  <td className="p-2 font-mono text-muted-foreground print:text-gray-800">{api.apiName}</td>
                  <td className="p-2 text-center">
                    <span className={`inline-block w-2 h-2 rounded-full ${api.status === 'success' ? 'bg-success' : api.status === 'failed' ? 'bg-danger' : 'bg-warning'}`}></span>
                  </td>
                  <td className="p-2 text-right font-mono print:text-black">{api.httpStatus || '-'}</td>
                  <td className="p-2 text-right font-mono print:text-black">{api.durationMs ? `${api.durationMs}ms` : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      
      {/* 부록 C: 면책 조항 */}
      <section className="bg-muted/30 p-5 rounded-lg border border-border print:bg-gray-50 print:border-gray-300 print:break-inside-avoid">
        <h4 className="flex items-center gap-2 text-[14px] font-bold mb-3 text-warning print:text-gray-800">
          <ShieldAlert className="h-4 w-4" />
          C. 제한 및 면책 문구 (Disclaimer)
        </h4>
        <div className="text-[11px] leading-relaxed text-muted-foreground whitespace-pre-wrap print:text-gray-700">
          {SAFETY_NOTICE}
        </div>
      </section>
    </div>
  );
}
