import { createFileRoute, Link, Outlet, notFound, useRouterState } from "@tanstack/react-router";
import { FileText } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { getPatientAnalysis } from "@/features/analysis/analysisResultRepository";
import { getPatientById } from "@/features/patients/patientRepository";

export const Route = createFileRoute("/patients/$patientId")({
  loader: async ({ params }) => {
    const patient = await getPatientById(params.patientId);
    if (!patient) throw notFound();
    const analysis = await getPatientAnalysis(patient);
    return { patient, analysis };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.patient.id} 대시보드 — OncoGuide AI` },
      {
        name: "description",
        content: `${loaderData?.patient.cancerType} ${loaderData?.patient.stage}기 환자의 통합 분석 대시보드.`,
      },
    ],
  }),
  component: PatientLayout,
  notFoundComponent: () => (
    <AppShell>
      <div className="p-12 text-center">
        <h1 className="text-[20px] font-bold">환자를 찾을 수 없습니다.</h1>
        <Button asChild className="mt-4">
          <Link to="/patients">환자 목록으로</Link>
        </Button>
      </div>
    </AppShell>
  ),
});

function PatientLayout() {
  const { patient } = Route.useLoaderData();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const tabs = [
    { to: `/patients/${patient.id}`, label: "종합 분석", exact: true },
    { to: `/patients/${patient.id}/report`, label: "리포트" },
  ];

  return (
    <AppShell>
      {/* Patient summary bar */}
      <header className="flex h-[88px] items-center gap-6 border-b border-border bg-card px-6">
        <div>
          <div className="font-mono text-[18px] font-bold text-primary">{patient.id}</div>
          <div className="text-[12px] text-muted-foreground">
            마지막 분석 {patient.lastAnalyzedAt}
          </div>
        </div>
        <SumItem k="암종/병기" v={`${patient.cancerType} ${patient.stage}기`} />
        <SumItem
          k="성별/나이"
          v={`${patient.sex === "M" ? "남" : patient.sex === "F" ? "여" : "미상"} / ${
            patient.age
          }세`}
        />
        <SumItem k="항암제" v={patient.treatmentDrug} />
        <SumItem k="치료 목적" v={patient.treatmentPurpose} />
        <div className="ml-auto flex gap-2">
          <Button asChild size="sm" className="bg-primary hover:bg-[var(--primary-hover)]">
            <Link to="/patients/$patientId/report" params={{ patientId: patient.id }}>
              <FileText className="mr-1 h-4 w-4" />
              리포트 생성
            </Link>
          </Button>
        </div>
      </header>

      {/* Tabs */}
      <nav className="flex items-center gap-1 border-b border-border bg-card px-6">
        {tabs.map((t) => {
          const active = t.exact ? pathname === t.to : pathname === t.to;
          return (
            <Link
              key={t.to}
              to={t.to}
              className={`relative inline-flex h-11 items-center px-3 text-[13px] font-semibold transition-colors ${
                active ? "text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
              {active && (
                <span className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-primary" />
              )}
            </Link>
          );
        })}
      </nav>

      <Outlet />
    </AppShell>
  );
}

function SumItem({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{k}</div>
      <div className="text-[14px] font-semibold text-foreground">{v}</div>
    </div>
  );
}
