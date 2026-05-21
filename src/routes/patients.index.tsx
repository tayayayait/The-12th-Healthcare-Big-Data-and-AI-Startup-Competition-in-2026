import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Search, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/status-badge";
import {
  listPatientSummaries,
  deletePatient,
  type PatientDataSource,
  type PatientSummary,
} from "@/features/patients/patientRepository";

export const Route = createFileRoute("/patients/")({
  head: () => ({
    meta: [
      { title: "환자 목록 — OncoGuide AI" },
      { name: "description", content: "분석 대상 환자를 검색하고 선택합니다." },
    ],
  }),
  component: PatientsPage,
});

function PatientsPage() {
  const [q, setQ] = useState("");
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [dataSource, setDataSource] = useState<PatientDataSource>("sample");
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listPatientSummaries()
      .then((result) => {
        if (!active) return;
        setPatients(result.patients);
        setDataSource(result.dataSource);
        setSyncError(result.error ?? null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDelete = async (patientId: string, databaseId: string | undefined, dataSource: PatientDataSource) => {
    if (dataSource === "sample") {
      alert("샘플 환자 데이터는 삭제할 수 없습니다.");
      return;
    }
    if (!databaseId) return;

    if (!confirm(`${patientId} 환자 기록을 삭제하시겠습니까?`)) {
      return;
    }

    const result = await deletePatient(databaseId);
    if (result.success) {
      setPatients((prev) => prev.filter((p) => p.databaseId !== databaseId));
    } else {
      alert(result.error || "삭제에 실패했습니다.");
    }
  };

  const filtered = patients.filter(
    (p) =>
      p.id.toLowerCase().includes(q.toLowerCase()) ||
      p.cancerType.includes(q) ||
      p.treatmentDrug.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <AppShell>
      <PageHeader
        title="환자 목록"
        description="분석 대상 환자를 검색하고 선택하세요."
        actions={
          <Button asChild className="bg-primary hover:bg-[var(--primary-hover)]">
            <Link to="/patients/new">
              <Plus className="mr-1 h-4 w-4" />새 환자 분석
            </Link>
          </Button>
        }
      />
      <div className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="relative w-[320px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="환자 ID, 암종, 항암제 검색"
              className="h-10 pl-9"
            />
          </div>
          <div className="text-[12px] text-muted-foreground tabular">
            전체 {patients.length}건 · 표시 {filtered.length}건 ·{" "}
            {dataSource === "supabase" ? "Supabase" : "샘플"}
          </div>
        </div>

        {syncError && (
          <div className="mb-4 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-[12px] text-warning">
            {syncError}
          </div>
        )}

        {loading ? (
          <div className="rounded-lg border border-border bg-card p-12 text-center text-[13px] text-muted-foreground">
            환자 데이터를 불러오는 중...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-border bg-card p-12 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
              <Plus className="h-7 w-7 text-primary" />
            </div>
            <div className="text-[18px] font-bold text-foreground">
              환자 분석을 시작하세요
            </div>
            <p className="mx-auto mt-2 max-w-lg text-[13px] text-muted-foreground">
              환자의 임상 메모를 입력하면 AI가 자동으로 구조화하고, 공공 보건의료 빅데이터에서 
              유사 환자군, 약물 근거, 임상시험 후보를 조회하여 통합 리포트를 생성합니다.
            </p>
            <div className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-4 text-[12px]">
              <div className="rounded-lg bg-muted/50 p-3">
                <div className="font-bold text-primary">1단계</div>
                <div className="mt-1 text-muted-foreground">환자 정보 입력</div>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <div className="font-bold text-primary">2단계</div>
                <div className="mt-1 text-muted-foreground">AI 자동 분석</div>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <div className="font-bold text-primary">3단계</div>
                <div className="mt-1 text-muted-foreground">통합 리포트 확인</div>
              </div>
            </div>
            <Button asChild className="mt-6 bg-primary hover:bg-[var(--primary-hover)]">
              <Link to="/patients/new">
                <Plus className="mr-1 h-4 w-4" />
                새 환자 분석 시작
              </Link>
            </Button>
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <table className="w-full text-[13px]">
              <thead className="bg-muted">
                <tr className="h-11 text-left text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="w-[120px] px-3">환자 ID</th>
                  <th className="w-[120px] px-3">암종</th>
                  <th className="w-[80px] px-3 text-center">병기</th>
                  <th className="w-[120px] px-3">성별/나이</th>
                  <th className="w-[200px] px-3">항암요법</th>
                  <th className="w-[120px] px-3">분석 상태</th>
                  <th className="w-[160px] px-3">최근 분석</th>
                  <th className="w-[96px] px-3 text-right">작업</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr
                    key={p.id}
                    className="h-[52px] border-t border-border transition-colors hover:bg-muted/40"
                  >
                    <td className="px-3 font-mono font-semibold text-primary">{p.id}</td>
                    <td className="px-3">{p.cancerType}</td>
                    <td className="px-3 text-center tabular">{p.stage}</td>
                    <td className="px-3">
                      {p.sex === "M" ? "남" : "여"} / <span className="tabular">{p.age}</span>
                    </td>
                    <td className="px-3">{p.treatmentDrug}</td>
                    <td className="px-3">
                      <StatusBadge status={p.analysisStatus} />
                    </td>
                    <td className="px-3 tabular text-muted-foreground">{p.lastAnalyzedAt}</td>
                    <td className="px-3 text-right">
                      <div className="flex justify-end gap-1">
                        <Button asChild variant="ghost" size="sm">
                          <Link to="/patients/$patientId" params={{ patientId: p.id }}>
                            보기
                          </Link>
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => handleDelete(p.id, p.databaseId, p.dataSource)}
                          title="삭제"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
