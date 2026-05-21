import {
  isSupabaseConfigured,
  SUPABASE_PROJECT_ID,
  supabaseAnonKey,
  supabaseRestUrl,
  supabaseUrl,
} from "./config";
import { getIntegrationStatus } from "./functions";

export interface ApiStatusRow {
  name: string;
  authStatus: "ok" | "missing" | "error";
  lastCalled: string;
  avgMs: number | null;
  failRate: number;
  lastError: string | null;
  status: "정상" | "지연" | "실패" | "미설정";
}

function nowText() {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date());
}

async function checkSupabaseRest(): Promise<ApiStatusRow> {
  if (!isSupabaseConfigured()) {
    return {
      name: `Supabase REST (${SUPABASE_PROJECT_ID})`,
      authStatus: "missing",
      lastCalled: "—",
      avgMs: null,
      failRate: 0,
      lastError: "VITE_SUPABASE_URL 또는 VITE_SUPABASE_ANON_KEY 미설정",
      status: "미설정",
    };
  }

  const startedAt = performance.now();
  try {
    const response = await fetch(supabaseRestUrl, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
      },
    });
    return {
      name: `Supabase REST (${SUPABASE_PROJECT_ID})`,
      authStatus: response.ok ? "ok" : "error",
      lastCalled: nowText(),
      avgMs: Math.round(performance.now() - startedAt),
      failRate: response.ok ? 0 : 100,
      lastError: response.ok ? null : `HTTP ${response.status}`,
      status: response.ok ? "정상" : "실패",
    };
  } catch (error) {
    return {
      name: `Supabase REST (${SUPABASE_PROJECT_ID})`,
      authStatus: "error",
      lastCalled: nowText(),
      avgMs: Math.round(performance.now() - startedAt),
      failRate: 100,
      lastError: error instanceof Error ? error.message : "확실한 정보 없음",
      status: "실패",
    };
  }
}

function staticExternalRows(): ApiStatusRow[] {
  return [
    {
      name: "국립암센터 Liver13/lvlDiagByType",
      authStatus: "missing",
      lastCalled: "—",
      avgMs: null,
      failRate: 0,
      lastError: "Edge Function Secret 확인 필요",
      status: "미설정",
    },
    {
      name: "HIRA 의약품성분약효",
      authStatus: "missing",
      lastCalled: "—",
      avgMs: null,
      failRate: 0,
      lastError: "Edge Function Secret 확인 필요",
      status: "미설정",
    },
    {
      name: "Gemini API",
      authStatus: "missing",
      lastCalled: "—",
      avgMs: null,
      failRate: 0,
      lastError: "Edge Function Secret 확인 필요",
      status: "미설정",
    },
    {
      name: "openFDA Drug Event",
      authStatus: "ok",
      lastCalled: "—",
      avgMs: null,
      failRate: 0,
      lastError: "API key 없이도 제한 호출 가능",
      status: "정상",
    },
    {
      name: "RxNorm RxNav",
      authStatus: "ok",
      lastCalled: "—",
      avgMs: null,
      failRate: 0,
      lastError: null,
      status: "정상",
    },
    {
      name: "ClinicalTrials.gov v2",
      authStatus: "ok",
      lastCalled: "—",
      avgMs: null,
      failRate: 0,
      lastError: null,
      status: "정상",
    },
  ];
}

export async function loadApiStatusRows(): Promise<ApiStatusRow[]> {
  const restRow = await checkSupabaseRest();
  const edgeRow: ApiStatusRow = {
    name: `Supabase Edge Functions (${supabaseUrl}/functions/v1)`,
    authStatus: isSupabaseConfigured() ? "ok" : "missing",
    lastCalled: "—",
    avgMs: null,
    failRate: 0,
    lastError: isSupabaseConfigured() ? "배포 후 실시간 확인" : "Supabase 환경변수 미설정",
    status: isSupabaseConfigured() ? "정상" : "미설정",
  };

  if (restRow.status !== "정상") {
    return [
      restRow,
      {
        ...edgeRow,
        authStatus: "error",
        failRate: 100,
        status: "실패",
        lastError: "Supabase REST 인증 실패로 확인 생략",
      },
      ...staticExternalRows(),
    ];
  }

  const rows = [restRow, edgeRow];

  try {
    const startedAt = performance.now();
    const envelope = await getIntegrationStatus();
    const duration = Math.round(performance.now() - startedAt);
    if (!envelope.ok || !envelope.data) {
      throw new Error(envelope.errors?.[0]?.message ?? "Edge Function 응답 오류");
    }
    const functionRows = envelope.data.integrations.map<ApiStatusRow>((item) => ({
      name: item.apiName,
      authStatus: item.configured ? "ok" : item.required ? "missing" : "ok",
      lastCalled: nowText(),
      avgMs: duration,
      failRate: item.ready ? 0 : 100,
      lastError: item.ready ? null : `${item.envName} 미설정`,
      status: item.ready ? "정상" : "미설정",
    }));
    return [...rows, ...functionRows, ...staticExternalRows().slice(3)];
  } catch (error) {
    return [
      ...rows,
      {
        name: "integrations-status Edge Function",
        authStatus: "error",
        lastCalled: nowText(),
        avgMs: null,
        failRate: 100,
        lastError: error instanceof Error ? error.message : "배포 전 또는 호출 실패",
        status: "실패",
      },
      ...staticExternalRows(),
    ];
  }
}
