import type { FullReportData } from "../../features/reports/reportDataAssembler";
import { Activity } from "lucide-react";
import { ReportSection } from "./ReportSection";
import { SafetyNotice } from "../safety-notice";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";

const survivalData = [
  { t: "0", cohort: 100, patient: 100 },
  { t: "3개월", cohort: 92, patient: 88 },
  { t: "6개월", cohort: 81, patient: 72 },
  { t: "12개월", cohort: 64, patient: 51 },
];

interface ReportPrognosisChartProps {
  data: FullReportData;
}

export function ReportPrognosisChart({ data }: ReportPrognosisChartProps) {
  // 실제 구현시 data.analysis.survivalData 등이 있다면 사용
  
  return (
    <ReportSection id="sec-prognosis" title="3. 예후 참고 데이터" icon={<Activity className="h-5 w-5" />}>
      {/* 웹 화면 (차트) */}
      <div className="print:hidden">
        <div className="h-[250px] mb-4">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={survivalData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" />
              <XAxis dataKey="t" stroke="#64748B" fontSize={12} />
              <YAxis stroke="#64748B" fontSize={12} domain={[0, 100]} unit="%" />
              <Tooltip
                contentStyle={{
                  background: "#FFF",
                  border: "1px solid #D9E2EC",
                  borderRadius: 6,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12, paddingTop: "10px" }} />
              <Line
                type="monotone"
                dataKey="cohort"
                name="유사 환자군"
                stroke="#0F766E"
                strokeWidth={2.5}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
              <Line
                type="monotone"
                dataKey="patient"
                name="입력 환자 참고선"
                stroke="#D97706"
                strokeWidth={2.5}
                strokeDasharray="5 5"
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
      
      {/* 인쇄 화면 (테이블) */}
      <div className="hidden print:block mb-4">
        <table className="w-full text-[12px] border-collapse">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 p-2 text-left">경과 시점</th>
              <th className="border border-gray-300 p-2 text-right">유사 환자군 생존율(%)</th>
              <th className="border border-gray-300 p-2 text-right">입력 환자 참고선(%)</th>
            </tr>
          </thead>
          <tbody>
            {survivalData.map((row, idx) => (
              <tr key={idx}>
                <td className="border border-gray-300 p-2 text-left font-medium">{row.t}</td>
                <td className="border border-gray-300 p-2 text-right">{row.cohort}%</td>
                <td className="border border-gray-300 p-2 text-right">{row.patient}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      <SafetyNotice compact />
    </ReportSection>
  );
}
