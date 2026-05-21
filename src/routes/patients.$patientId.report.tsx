import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Copy, Printer, FileText, Download } from "lucide-react";
import { toast } from "sonner";
import { Route as PatientRoute } from "./patients.$patientId";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  buildFallbackGeneratedReport,
  renderGeneratedReportMarkdown,
} from "@/features/reports/reportModel";
import {
  parseGeneratedReport,
  type GeneratedReport,
  type ReportLength,
  type ReportTone,
} from "@/features/reports/reportSchemas";
import { getLatestGeneratedReport } from "@/features/reports/reportRepository";
import { generateReport as generateReportViaSupabase } from "@/lib/supabase/functions";
import { useQuery } from "@tanstack/react-query";
import { executeLiteratureSearch } from "@/features/literature/literatureService";
import { assembleFullReportData } from "@/features/reports/reportDataAssembler";

// 리포트 컴포넌트 임포트
import { ReportPatientProfile } from "@/components/report/ReportPatientProfile";
import { ReportAISummary } from "@/components/report/ReportAISummary";
import { ReportPrognosisChart } from "@/components/report/ReportPrognosisChart";
import { ReportDrugInfo } from "@/components/report/ReportDrugInfo";
import { ReportAdverseEvents } from "@/components/report/ReportAdverseEvents";
import { ReportCohortStats } from "@/components/report/ReportCohortStats";
import { ReportClinicalTrials } from "@/components/report/ReportClinicalTrials";
import { ReportLiterature } from "@/components/report/ReportLiterature";
import { ReportAppendix } from "@/components/report/ReportAppendix";

export const Route = createFileRoute("/patients/$patientId/report")({
  component: ReportPage,
});

function ReportPage() {
  const { patient, analysis } = PatientRoute.useLoaderData();
  const [tone, setTone] = useState<ReportTone>("clinician");
  const [length, setLength] = useState<ReportLength>("standard");
  const [showSources, setShowSources] = useState(true);
  const [generatedReport, setGeneratedReport] = useState<GeneratedReport | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const fallbackReport = useMemo(
    () => buildFallbackGeneratedReport({ patient, analysis }),
    [patient, analysis],
  );

  const report = generatedReport ?? fallbackReport;
  const isAnalysisReady = analysis.status === "success" || analysis.status === "partial_success";
  const literatureCachePatientId = patient.databaseId;

  // 기존 대시보드와 동일한 논문 쿼리 재사용 (캐시 히트)
  const { data: literatureResponse } = useQuery({
    queryKey: ["literature-search", "ko-management-v2", patient.id],
    queryFn: () =>
      executeLiteratureSearch(
        {
          patientId: patient.id,
          cancerType: patient.cancerType,
          stage: patient.stage,
          patientAge: patient.age > 0 ? patient.age : null,
          drugName: patient.treatmentDrug,
          categories: ["diet", "lifestyle", "drug_therapy", "surgery"],
          maxResultsPerCategory: 5,
        },
        { cachePatientId: literatureCachePatientId },
      ),
    enabled: isAnalysisReady,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 60,
  });

  const fullReportData = useMemo(() => {
    return assembleFullReportData(patient, analysis, report, literatureResponse);
  }, [patient, analysis, report, literatureResponse]);

  const canGenerateWithGemini = Boolean(
    analysis.source === "supabase" && analysis.analysisRunId && analysis.evidenceItems.length > 0,
  );

  useEffect(() => {
    if (analysis.source !== "supabase" || !analysis.analysisRunId) {
      return;
    }

    let active = true;
    void getLatestGeneratedReport(analysis.analysisRunId).then((storedReport) => {
      if (active && storedReport) {
        setGeneratedReport(storedReport);
      }
    });

    return () => {
      active = false;
    };
  }, [analysis.analysisRunId, analysis.source]);

  async function runGenerateReport() {
    setGenerateError(null);

    if (!canGenerateWithGemini || !analysis.analysisRunId) {
      setGeneratedReport(fallbackReport);
      toast.info("저장된 분석 근거를 기준으로 로컬 리포트를 표시했습니다.");
      return;
    }

    setIsGenerating(true);
    try {
      const envelope = await generateReportViaSupabase({
        analysisRunId: analysis.analysisRunId,
        reportType: "clinician_summary",
        tone,
        length,
        showSources,
      });

      if (!envelope.ok || !envelope.data) {
        throw new Error(envelope.errors?.[0]?.message ?? "리포트 생성 응답이 비어 있습니다.");
      }

      setGeneratedReport(parseGeneratedReport(envelope.data));
    } catch (error) {
      setGenerateError(error instanceof Error ? error.message : "리포트 생성에 실패했습니다.");
    } finally {
      setIsGenerating(false);
    }
  }

  function handlePrint() {
    window.print();
  }

  function handleCopyMarkdown() {
    const markdown = renderGeneratedReportMarkdown({ patient, report, showSources });
    navigator.clipboard.writeText(markdown);
    toast.success("Markdown 리포트를 클립보드에 복사했습니다. (텍스트 요약 버전)");
  }

  return (
    <div className="grid grid-cols-1 gap-6 p-6 xl:grid-cols-[1fr_320px]">
      <article className="report-container max-w-[900px] mx-auto w-full">
        <header className="report-header mb-6 flex flex-col gap-2 border-b-2 border-primary pb-4 print:mb-8 print:pb-4">
          <div className="flex items-center justify-between">
            <h1 className="text-[24px] font-bold tracking-tight text-foreground print:text-black">
              OncoGuide AI 종합 분석 리포트
            </h1>
            <div className="hidden print:block text-[12px] text-gray-500 font-mono">
              {new Date().toISOString().slice(0, 10)}
            </div>
          </div>
          <p className="text-[13px] text-muted-foreground print:text-gray-700">
            {tone === "clinician" ? "의료진 검토용" : "환자 설명용 초안"} | {patient.id}
          </p>
        </header>

        {/* --- 리포트 섹션 렌더링 --- */}
        <div className="space-y-6 print:space-y-0">
          <ReportPatientProfile data={fullReportData} />
          <ReportAISummary data={fullReportData} />
          <ReportPrognosisChart data={fullReportData} />
          <ReportDrugInfo data={fullReportData} />
          <ReportAdverseEvents data={fullReportData} />
          <ReportCohortStats data={fullReportData} />
          <ReportClinicalTrials data={fullReportData} />
          <ReportLiterature data={fullReportData} />
          <ReportAppendix data={fullReportData} />
        </div>
      </article>

      {/* --- 사이드바 (인쇄 시 숨김) --- */}
      <aside className="space-y-4 print-hide">
        <section className="sticky top-6 rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-[15px] font-bold">생성/출력 설정</h2>

          <div className="space-y-4 mb-6 pb-4 border-b border-border/60">
            <div className="space-y-3">
              <div>
                <Label className="text-[13px] font-semibold">리포트 톤</Label>
                <Select value={tone} onValueChange={(value) => setTone(value as ReportTone)}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="clinician">의료진 검토용</SelectItem>
                    <SelectItem value="patient_draft">환자 설명 초안</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[13px] font-semibold">AI 요약 길이</Label>
                <Select value={length} onValueChange={(value) => setLength(value as ReportLength)}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="short">짧게</SelectItem>
                    <SelectItem value="standard">표준</SelectItem>
                    <SelectItem value="detailed">상세</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between rounded border border-border p-2">
                <Label className="text-[13px] font-semibold">AI 요약 출처 표시</Label>
                <Switch checked={showSources} onCheckedChange={setShowSources} />
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <Button
                className="w-full bg-primary hover:bg-[var(--primary-hover)]"
                disabled={isGenerating}
                onClick={runGenerateReport}
              >
                {isGenerating ? "AI 소견 다시 생성 중..." : "AI 요약 재생성 (Gemini)"}
              </Button>
              {!canGenerateWithGemini && (
                <p className="text-[11px] text-muted-foreground leading-relaxed mt-1">
                  데이터베이스 분석 실행 기록이 없어 데모 요약만 표시됩니다.
                </p>
              )}
              {generateError && <p className="text-[12px] text-danger mt-1">{generateError}</p>}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-[13px] font-semibold mb-2 text-foreground">내보내기</h3>
            <Button
              variant="outline"
              className="w-full bg-white hover:bg-gray-50 text-[#0F766E] border-[#0F766E] hover:text-[#0B5F59]"
              onClick={handlePrint}
            >
              <Printer className="mr-1.5 h-4 w-4" />
              PDF 저장 / 인쇄하기
            </Button>
            <Button
              variant="outline"
              className="w-full text-muted-foreground"
              onClick={handleCopyMarkdown}
            >
              <Copy className="mr-1.5 h-4 w-4" />
              텍스트 버전 복사
            </Button>
          </div>
        </section>
      </aside>
    </div>
  );
}
