import type { FullReportData } from "../../features/reports/reportDataAssembler";
import { AlertTriangle } from "lucide-react";
import { ReportSection } from "./ReportSection";
import { SourceBadge } from "../status-badge";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

interface ReportAdverseEventsProps {
  data: FullReportData;
}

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

export function ReportAdverseEvents({ data }: ReportAdverseEventsProps) {
  const { analysis, hasAdverseData } = data;
  
  if (!hasAdverseData || !analysis.adverseEventSignal) {
    return (
      <ReportSection id="sec-adverse" title="5. 부작용 이상사례 근거" icon={<AlertTriangle className="h-5 w-5" />}>
        <p className="py-6 text-center text-[13px] text-muted-foreground print:text-black">
          표시할 openFDA 근거가 없습니다.
        </p>
      </ReportSection>
    );
  }
  
  const { totalReports, seriousReportCount, topReactions } = analysis.adverseEventSignal;
  const chartData = topReactions.map((item) => ({
    name: formatAdverseReactionLabel(item.reaction),
    count: item.count,
  }));
  
  return (
    <ReportSection id="sec-adverse" title="5. 부작용 이상사례 근거" icon={<AlertTriangle className="h-5 w-5" />}>
      <div className="flex justify-between items-end mb-4">
        <div className="flex gap-4 text-[12px] print:text-[13px]">
          <div>
            <span className="text-muted-foreground print:text-gray-700 font-medium">총 보고 건수:</span>
            <span className="ml-2 font-semibold font-mono print:text-black">
              {totalReports ? totalReports.toLocaleString() : "확실한 정보 없음"}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground print:text-gray-700 font-medium">중대 보고 건수:</span>
            <span className="ml-2 font-semibold font-mono print:text-black">
              {seriousReportCount ? seriousReportCount.toLocaleString() : "미상"}
            </span>
          </div>
        </div>
        <div className="print:hidden">
          <SourceBadge source="openFDA" />
        </div>
      </div>
      
      {/* 웹 화면 (차트) */}
      <div className="print:hidden">
        <div className="h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} layout="vertical" margin={{ left: 30, right: 10, top: 0, bottom: 0 }}>
              <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#64748B" fontSize={11} />
              <YAxis
                dataKey="name"
                type="category"
                stroke="#64748B"
                fontSize={11}
                width={110}
              />
              <Tooltip
                contentStyle={{ background: "#FFF", border: "1px solid #D9E2EC", fontSize: 12, borderRadius: 6 }}
                cursor={{ fill: 'rgba(226, 232, 240, 0.4)' }}
              />
              <Bar dataKey="count" fill="#DC2626" radius={[0, 4, 4, 0]} barSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      
      {/* 인쇄 화면 (테이블) */}
      <div className="hidden print:block">
        <table className="w-full text-[12px] border-collapse mt-2">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 p-2 text-center w-12">순위</th>
              <th className="border border-gray-300 p-2 text-left">이상사례 (부작용)</th>
              <th className="border border-gray-300 p-2 text-right">신고 건수</th>
            </tr>
          </thead>
          <tbody>
            {chartData.map((row, idx) => (
              <tr key={idx}>
                <td className="border border-gray-300 p-2 text-center font-mono">{idx + 1}</td>
                <td className="border border-gray-300 p-2 text-left font-medium">{row.name}</td>
                <td className="border border-gray-300 p-2 text-right font-mono">{row.count.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      <div className="mt-3 text-[11px] text-muted-foreground bg-muted/20 p-2 rounded print:bg-white print:border-none print:p-0 print:mt-2 print:text-[10px] print:text-gray-500">
        openFDA 자발 신고 집계입니다. 이 데이터는 발생률이나 항암제와의 인과관계를 확정하지 않습니다.
      </div>
    </ReportSection>
  );
}
