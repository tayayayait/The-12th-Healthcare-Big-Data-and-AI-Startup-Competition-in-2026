import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/status-badge";
import { loadApiStatus } from "@/features/api-status/apiStatusRepository";
import type {
  ApiAuthStatus,
  ApiRuntimeStatus,
  ApiStatusRow,
} from "@/features/api-status/apiStatusModel";

export const Route = createFileRoute("/settings/api")({
  loader: () => loadApiStatus(),
  head: () => ({
    meta: [
      { title: "API 상태 — OncoGuide AI" },
      { name: "description", content: "외부 공공데이터 및 AI API 연동 상태와 실패 로그." },
    ],
  }),
  component: ApiStatusPage,
});

function ApiStatusPage() {
  const { rows, checkedAt, error } = Route.useLoaderData();

  return (
    <AppShell>
      <PageHeader
        title="API 상태"
        description="최근 API 호출 로그와 Edge Function Secret 설정 상태를 함께 확인합니다."
      />
      <div className="space-y-4 p-6">
        <section className="rounded-lg border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-bold">연동 상태 요약</h2>
              <p className="mt-1 text-[12px] text-muted-foreground">
                기준 시각: {formatCheckedAt(checkedAt)}
              </p>
            </div>
            <Summary rows={rows} />
          </div>
          {error && (
            <div className="mt-3 rounded border border-warning/40 bg-warning/10 p-3 text-[12px] text-warning">
              {error}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-lg border border-border bg-card">
          <table className="w-full text-[13px]">
            <thead className="bg-muted text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
              <tr className="h-11 text-left">
                <th className="px-3">API</th>
                <th className="w-[110px] px-3">인증 상태</th>
                <th className="w-[170px] px-3">마지막 호출</th>
                <th className="w-[120px] px-3 text-right">평균 응답</th>
                <th className="w-[100px] px-3 text-right">실패율</th>
                <th className="w-[100px] px-3">상태</th>
                <th className="px-3">최근 오류 / 용도</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <ApiStatusTableRow key={row.name} row={row} />
              ))}
            </tbody>
          </table>
        </section>

        <p className="text-[12px] text-muted-foreground">
          상태 기준: 최근 호출 실패 또는 실패율 5% 이상은 실패, 평균 응답 3초 이상은 지연, 필수
          Secret 누락은 미설정입니다. openFDA API key는 선택값이므로 미설정이어도 호출은 가능합니다.
        </p>
      </div>
    </AppShell>
  );
}

function ApiStatusTableRow({ row }: { row: ApiStatusRow }) {
  return (
    <tr className="h-12 border-t border-border hover:bg-muted/30">
      <td className="px-3 font-medium">{row.name}</td>
      <td className="px-3">
        <Badge tone={authTone(row.authStatus)}>{authLabel(row.authStatus)}</Badge>
      </td>
      <td className="px-3 tabular text-muted-foreground">{row.lastCalled}</td>
      <td className="px-3 text-right tabular">{row.avgMs !== null ? `${row.avgMs} ms` : "없음"}</td>
      <td className="px-3 text-right tabular">{row.failRate.toFixed(1)}%</td>
      <td className="px-3">
        <Badge tone={statusTone(row.status)}>{row.status}</Badge>
      </td>
      <td className="px-3 text-[12px] text-muted-foreground">
        {(row.lastError ?? row.usedFor.join(", ")) || "확실한 정보 없음"}
      </td>
    </tr>
  );
}

function Summary({ rows }: { rows: ApiStatusRow[] }) {
  const counts = rows.reduce<Record<ApiRuntimeStatus, number>>(
    (acc, row) => {
      acc[row.status] += 1;
      return acc;
    },
    { 정상: 0, 지연: 0, 실패: 0, 미설정: 0 },
  );

  return (
    <div className="flex flex-wrap gap-2">
      <Badge tone="success">정상 {counts["정상"]}</Badge>
      <Badge tone="warning">지연 {counts["지연"]}</Badge>
      <Badge tone="danger">실패 {counts["실패"]}</Badge>
      <Badge tone="neutral">미설정 {counts["미설정"]}</Badge>
    </div>
  );
}

function authLabel(status: ApiAuthStatus) {
  if (status === "ok") return "등록";
  if (status === "missing") return "미설정";
  return "오류";
}

function authTone(status: ApiAuthStatus) {
  if (status === "ok") return "success";
  if (status === "missing") return "neutral";
  return "danger";
}

function statusTone(status: ApiRuntimeStatus) {
  if (status === "정상") return "success";
  if (status === "지연") return "warning";
  if (status === "실패") return "danger";
  return "neutral";
}

function formatCheckedAt(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(value));
}
