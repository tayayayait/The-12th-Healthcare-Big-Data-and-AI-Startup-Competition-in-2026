import { isSupabaseConfigured } from "@/lib/supabase/config";
import { supabase } from "@/lib/supabase/client";
import {
  getPatient,
  SAMPLE_PATIENTS,
  type AnalysisStatus,
  type SamplePatient,
} from "@/lib/sample-patients";
import {
  parsePatientInputForm,
  type PatientInputFormInput,
} from "@/features/patients/patientSchemas";

export type PatientDataSource = "supabase" | "sample";

export interface PatientSummary extends SamplePatient {
  dataSource: PatientDataSource;
  databaseId?: string;
  syncError?: string;
}

export interface PatientListResult {
  patients: PatientSummary[];
  dataSource: PatientDataSource;
  error?: string;
}

export interface CreatePatientDraftResult {
  patient: PatientSummary;
  dataSource: PatientDataSource;
  error?: string;
}

interface SupabasePatientRow {
  id: string;
  display_name: string;
  age: number | null;
  sex: "M" | "F" | "unknown";
  cancer_type: string;
  diagnosis_code: string | null;
  stage: string | null;
  source_text: string | null;
  created_at: string;
  updated_at: string;
}

interface SupabaseDrugRow {
  patient_id: string;
  raw_name: string;
  normalized_name: string | null;
  rxcui: string | null;
}

interface SupabaseAnalysisRunRow {
  patient_id: string;
  status: "running" | "partial_success" | "success" | "failed";
  started_at: string;
  finished_at: string | null;
}

const fallbackPatients = (error?: string): PatientListResult => ({
  patients: [],
  dataSource: "sample",
  error,
});

const formatDateTime = (value: string | null | undefined) => {
  if (!value) return "확실한 정보 없음";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "확실한 정보 없음";
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(/\. /g, "-")
    .replace(".", "");
};

const toAnalysisStatus = (run?: SupabaseAnalysisRunRow): AnalysisStatus => {
  if (!run) return "draft";
  if (run.status === "running") return "analyzing";
  if (run.status === "success") return "completed";
  return run.status;
};

const toCancerTypeLabel = (cancerType: string) => {
  if (cancerType === "hepatocellular_carcinoma" || cancerType === "liver_cancer") return "간암";
  return cancerType || "확실한 정보 없음";
};

const buildPatientSummary = (
  row: SupabasePatientRow,
  drugs: SupabaseDrugRow[],
  latestRun?: SupabaseAnalysisRunRow,
): PatientSummary => {
  const primaryDrug = drugs[0];
  return {
    id: row.display_name || row.id,
    databaseId: row.id,
    dataSource: "supabase",
    cancerType: toCancerTypeLabel(row.cancer_type),
    cancerTypeCode: row.cancer_type,
    stage: row.stage ?? "확실한 정보 없음",
    age: row.age ?? 0,
    sex: row.sex === "unknown" ? "M" : row.sex,
    treatmentDrug: primaryDrug?.raw_name ?? "확실한 정보 없음",
    treatmentDrugRx: primaryDrug?.rxcui ?? "확실한 정보 없음",
    treatmentPurpose: "확실한 정보 없음",
    comorbidities: [],
    analysisStatus: toAnalysisStatus(latestRun),
    lastAnalyzedAt: formatDateTime(
      latestRun?.finished_at ?? latestRun?.started_at ?? row.updated_at,
    ),
    riskScore: 0,
    sourceText: row.source_text ?? "",
  };
};

const groupByPatientId = <T extends { patient_id: string }>(items: T[]) =>
  items.reduce<Record<string, T[]>>((groups, item) => {
    groups[item.patient_id] = [...(groups[item.patient_id] ?? []), item];
    return groups;
  }, {});

const getLatestRunByPatientId = (runs: SupabaseAnalysisRunRow[]) =>
  runs.reduce<Record<string, SupabaseAnalysisRunRow>>((latest, run) => {
    const previous = latest[run.patient_id];
    if (!previous || new Date(run.started_at).getTime() > new Date(previous.started_at).getTime()) {
      latest[run.patient_id] = run;
    }
    return latest;
  }, {});

export const listPatientSummaries = async (): Promise<PatientListResult> => {
  if (!isSupabaseConfigured()) {
    return fallbackPatients("Supabase URL 또는 anon key가 설정되지 않았습니다.");
  }

  try {
    const { data, error } = await supabase
      .from("patients")
      .select(
        "id,display_name,age,sex,cancer_type,diagnosis_code,stage,source_text,created_at,updated_at",
      )
      .is("deleted_at", null)
      .order("updated_at", { ascending: false });

    if (error) throw error;

    const patientRows = (data ?? []) as SupabasePatientRow[];
    if (patientRows.length === 0) {
      return fallbackPatients("Supabase에 표시 가능한 환자 데이터가 없습니다.");
    }

    const patientIds = patientRows.map((patient) => patient.id);
    const [{ data: drugData }, { data: runData }] = await Promise.all([
      supabase
        .from("patient_drugs")
        .select("patient_id,raw_name,normalized_name,rxcui")
        .in("patient_id", patientIds),
      supabase
        .from("analysis_runs")
        .select("patient_id,status,started_at,finished_at")
        .in("patient_id", patientIds)
        .order("started_at", { ascending: false }),
    ]);

    const drugsByPatientId = groupByPatientId((drugData ?? []) as SupabaseDrugRow[]);
    const latestRunByPatientId = getLatestRunByPatientId(
      (runData ?? []) as SupabaseAnalysisRunRow[],
    );

    return {
      patients: patientRows.map((patient) =>
        buildPatientSummary(
          patient,
          drugsByPatientId[patient.id] ?? [],
          latestRunByPatientId[patient.id],
        ),
      ),
      dataSource: "supabase",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Supabase 환자 데이터 조회 실패";
    return fallbackPatients(message);
  }
};

export const getPatientById = async (patientId: string): Promise<PatientSummary | undefined> => {
  const samplePatient = getPatient(patientId);
  if (samplePatient) {
    return { ...samplePatient, dataSource: "sample" };
  }

  const result = await listPatientSummaries();
  return result.patients.find(
    (patient) => patient.id === patientId || patient.databaseId === patientId,
  );
};

const createDisplayName = () => {
  const suffix = Date.now().toString().slice(-4);
  return `PT-${suffix.padStart(4, "0")}`;
};

export const createPatientDraft = async (
  input: PatientInputFormInput,
): Promise<CreatePatientDraftResult> => {
  const parsed = parsePatientInputForm(input);
  const sampleFallback = getPatient("PT-0001");

  if (!sampleFallback) {
    throw new Error("샘플 환자 PT-0001을 찾을 수 없습니다.");
  }

  const fallback = (error: string): CreatePatientDraftResult => ({
    patient: { ...sampleFallback, dataSource: "sample", syncError: error },
    dataSource: "sample",
    error,
  });

  if (!isSupabaseConfigured()) {
    return fallback("Supabase URL 또는 anon key가 설정되지 않았습니다.");
  }

  // 데모 환경: 인증 없이도 환자 등록 가능 (user_id = null)
  let userId: string | null = null;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    userId = user?.id ?? null;
  } catch {
    // 인증 실패 시 무시 — user_id=null로 진행
  }

  const displayName = createDisplayName();
  const { data: patient, error: patientError } = await supabase
    .from("patients")
    .insert({
      ...(userId ? { user_id: userId } : {}),
      display_name: displayName,
      age: parsed.age,
      sex: parsed.sex,
      cancer_type: parsed.cancerType,
      diagnosis_code: "C22",
      stage: parsed.stage,
      source_text: parsed.sourceText,
    })
    .select(
      "id,display_name,age,sex,cancer_type,diagnosis_code,stage,source_text,created_at,updated_at",
    )
    .single();

  if (patientError || !patient) {
    return fallback(patientError?.message ?? "Supabase 환자 생성 실패");
  }

  const primaryDrug = parsed.treatmentDrugs[0];
  if (primaryDrug) {
    await supabase.from("patient_drugs").insert({
      patient_id: patient.id,
      raw_name: primaryDrug,
    });
  }

  return {
    patient: buildPatientSummary(patient as SupabasePatientRow, [
      {
        patient_id: patient.id,
        raw_name: primaryDrug ?? "확실한 정보 없음",
        normalized_name: null,
        rxcui: null,
      },
    ]),
    dataSource: "supabase",
  };
};

export const deletePatient = async (
  databaseId: string,
): Promise<{ success: boolean; error?: string }> => {
  if (!isSupabaseConfigured()) {
    return { success: false, error: "Supabase 설정이 되지 않았습니다." };
  }

  try {
    const { error } = await supabase
      .from("patients")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", databaseId);

    if (error) throw error;
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "환자 삭제 실패";
    return { success: false, error: message };
  }
};
