import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Sparkles, ArrowRight, Check, AlertCircle } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/status-badge";
import { SafetyNotice } from "@/components/safety-notice";
import { createPatientDraft } from "@/features/patients/patientRepository";
import type { TreatmentPurpose } from "@/features/patients/patientSchemas";
import {
  analyzePatient as analyzePatientViaSupabase,
  structurePatient as structurePatientViaSupabase,
} from "@/lib/supabase/functions";

export const Route = createFileRoute("/patients/new")({
  head: () => ({
    meta: [
      { title: "새 환자 분석 — OncoGuide AI" },
      { name: "description", content: "환자 정보를 입력하고 Gemini로 구조화합니다." },
    ],
  }),
  component: NewPatientPage,
});

type StructureState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; data: StructuredPatient }
  | { kind: "error"; message: string };

interface StructuredPatient {
  cancerType: string;
  stage: string;
  age: number | null;
  sex: "M" | "F" | "unknown";
  treatmentDrug: string;
  treatmentPurpose: string;
  comorbidities: string[];
  missingFields: string[];
}

function NewPatientPage() {
  const navigate = useNavigate();
  const [cancerType, setCancerType] = useState("liver_cancer");
  const [stage, setStage] = useState("");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState<"M" | "F">("M");
  const [drug, setDrug] = useState("");
  const [purpose, setPurpose] = useState<TreatmentPurpose>("first_line");
  const [memo, setMemo] = useState("");
  const [structure, setStructure] = useState<StructureState>({ kind: "idle" });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const memoOk = memo.trim().length >= 20;
  const reqOk = cancerType && stage && age && sex && drug;

  async function runStructure() {
    setStructure({ kind: "loading" });
    try {
      const envelope = await structurePatientViaSupabase({
        sourceText: memo,
        manual: {
          age: age ? Number(age) : null,
          sex,
          cancerType,
          stage: stage || undefined,
          treatmentDrugs: drug ? [drug] : [],
        },
      });

      if (!envelope.ok || !envelope.data) {
        throw new Error(envelope.errors?.[0]?.message ?? "Gemini 구조화 실패");
      }

      const firstDrug = envelope.data.treatmentDrugs[0];
      setStructure({
        kind: "done",
        data: {
          cancerType: envelope.data.cancerType,
          stage: envelope.data.stage || "확실한 정보 없음",
          age: envelope.data.age,
          sex: envelope.data.sex,
          treatmentDrug: firstDrug?.rawName ?? drug ?? "확실한 정보 없음",
          treatmentPurpose: purpose,
          comorbidities: envelope.data.comorbidities,
          missingFields: envelope.data.missingFields,
        },
      });
    } catch {
      // Edge Function 배포 전에도 입력 화면 검토가 가능하도록 로컬 결정론 결과를 사용한다.
      const missing: string[] = [];
      if (!stage) missing.push("stage");
      if (!age) missing.push("age");
      if (!drug) missing.push("treatmentDrug");
      setStructure({
        kind: "done",
        data: {
          cancerType,
          stage: stage || "확실한 정보 없음",
          age: age ? Number(age) : null,
          sex,
          treatmentDrug: drug || "확실한 정보 없음",
          treatmentPurpose: purpose,
          comorbidities: memo.includes("고혈압") ? ["hypertension"] : [],
          missingFields: missing,
        },
      });
    }
  }

  async function runAnalyze() {
    setIsAnalyzing(true);
    setAnalyzeError(null);

    try {
      const result = await createPatientDraft({
        sourceText: memo,
        cancerType,
        stage,
        age,
        sex,
        treatmentDrug: drug,
        treatmentPurpose: purpose,
      });

      if (result.dataSource === "supabase" && result.patient.databaseId) {
        const envelope = await analyzePatientViaSupabase({
          patientId: result.patient.databaseId,
          drugName: drug,
          condition: cancerType === "liver_cancer" ? "hepatocellular carcinoma" : cancerType,
          stage,
        });

        if (!envelope.data) {
          throw new Error(envelope.errors?.[0]?.message ?? "Analysis response was empty.");
        }
      }

      navigate({
        to: "/patients/$patientId",
        params: { patientId: result.patient.id },
      });
    } catch (error) {
      setAnalyzeError(error instanceof Error ? error.message : "Analysis failed.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  return (
    <AppShell>
      <PageHeader
        title="새 환자 분석"
        description="환자 정보를 입력하면 Gemini가 구조화 JSON을 생성합니다."
      />
      <div className="grid grid-cols-1 gap-6 p-6 xl:grid-cols-[minmax(560px,1fr)_420px]">
        {/* Left: input */}
        <div className="space-y-6">
          <Card title="기본 정보">
            <div className="grid grid-cols-2 gap-4">
              <Field label="암종" required>
                <Select value={cancerType} onValueChange={setCancerType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="liver_cancer">간암 (간세포암)</SelectItem>
                    <SelectItem value="other" disabled>
                      그 외 (MVP 미지원)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="병기" required>
                <Select value={stage} onValueChange={setStage}>
                  <SelectTrigger>
                    <SelectValue placeholder="선택하세요" />
                  </SelectTrigger>
                  <SelectContent>
                    {["I", "II", "III", "IV", "BCLC A", "BCLC B", "BCLC C"].map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="나이" required>
                <Input
                  type="number"
                  min={0}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="예: 62"
                />
              </Field>
              <Field label="성별" required>
                <div className="inline-flex rounded-md border border-input p-0.5">
                  {(["M", "F"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setSex(v)}
                      className={`h-9 w-16 rounded text-[13px] font-semibold transition ${
                        sex === v ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {v === "M" ? "남" : "여"}
                    </button>
                  ))}
                </div>
              </Field>
            </div>
          </Card>

          <Card title="치료 정보">
            <div className="grid grid-cols-2 gap-4">
              <Field label="항암제명" required>
                <div className="flex flex-col gap-2">
                  <Select
                    value={
                      drug === ""
                        ? ""
                        : [
                              "Sorafenib",
                              "Lenvatinib",
                              "Atezolizumab + Bevacizumab",
                              "Regorafenib",
                              "Cabozantinib",
                            ].includes(drug)
                          ? drug
                          : "custom"
                    }
                    onValueChange={(val) => {
                      if (val === "custom") {
                        setDrug("기타"); // 직접 입력 활성화를 위한 임시 상태
                      } else {
                        setDrug(val);
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="항암제를 선택하세요" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Sorafenib">Sorafenib (1차 / 넥사바)</SelectItem>
                      <SelectItem value="Lenvatinib">Lenvatinib (1차 / 렌비마)</SelectItem>
                      <SelectItem value="Atezolizumab + Bevacizumab">
                        Atezo+Beva (1차 / 티센트릭 병용)
                      </SelectItem>
                      <SelectItem value="Regorafenib">Regorafenib (2차 / 스티바가)</SelectItem>
                      <SelectItem value="Cabozantinib">Cabozantinib (2차 / 카보메틱스)</SelectItem>
                      <SelectItem value="custom">직접 입력...</SelectItem>
                    </SelectContent>
                  </Select>
                  {drug !== "" &&
                    ![
                      "Sorafenib",
                      "Lenvatinib",
                      "Atezolizumab + Bevacizumab",
                      "Regorafenib",
                      "Cabozantinib",
                    ].includes(drug) && (
                      <Input
                        value={drug === "기타" ? "" : drug}
                        onChange={(e) => setDrug(e.target.value)}
                        placeholder="항암제명을 직접 입력하세요"
                        autoFocus
                      />
                    )}
                </div>
              </Field>
              <Field label="치료 목적">
                <Select
                  value={purpose}
                  onValueChange={(value) => setPurpose(value as TreatmentPurpose)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="first_line">1차 치료</SelectItem>
                    <SelectItem value="second_line">2차 치료</SelectItem>
                    <SelectItem value="maintenance">유지요법</SelectItem>
                    <SelectItem value="palliative">완화치료</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </Card>

          <Card title="임상 메모">
            <Textarea
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="예: 간세포암 III기, Sorafenib 투여 예정, 고혈압 병력 있음..."
              className="min-h-[180px]"
            />
            <div className="mt-2 flex items-center justify-between text-[12px] text-muted-foreground">
              <span>최소 20자 이상 입력 시 Gemini 구조화 가능</span>
              <span className="tabular">{memo.trim().length} / 4000</span>
            </div>
          </Card>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={runStructure}
              disabled={!memoOk || structure.kind === "loading"}
              className="bg-primary hover:bg-[var(--primary-hover)]"
            >
              <Sparkles className="mr-1 h-4 w-4" />
              {structure.kind === "loading" ? "구조화 중..." : "Gemini로 구조화"}
            </Button>
            <Button variant="outline">수동 입력으로 계속</Button>
            <div className="ml-auto" />
            <Button
              onClick={runAnalyze}
              disabled={!(reqOk && structure.kind === "done") || isAnalyzing}
              className="bg-primary hover:bg-[var(--primary-hover)]"
            >
              분석 실행 <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </div>

          {!reqOk && (
            <p className="text-[12px] text-warning">
              분석 실행에 필요한 필수 항목입니다: 암종, 병기, 나이, 성별, 항암제.
            </p>
          )}
          {analyzeError && <p className="text-[12px] text-danger">{analyzeError}</p>}
        </div>

        {/* Right: structure preview */}
        <aside className="space-y-4">
          <Card title="구조화 결과">
            <StructurePanel state={structure} />
          </Card>
          <SafetyNotice />
        </aside>
      </div>
    </AppShell>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[13px] font-semibold">
        {label}
        {required && <span className="ml-0.5 text-danger">*</span>}
      </Label>
      {children}
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <h2 className="mb-3 text-[15px] font-bold">{title}</h2>
      {children}
    </section>
  );
}

function StructurePanel({ state }: { state: StructureState }) {
  if (state.kind === "idle") {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
        <Badge tone="neutral">대기</Badge>
        <p className="text-[13px] text-muted-foreground">
          좌측에서 임상 메모를 입력한 뒤 <strong>Gemini로 구조화</strong>를 눌러 주세요.
        </p>
      </div>
    );
  }
  if (state.kind === "loading") {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-12">
        <Badge tone="info">구조화 중</Badge>
        <div className="h-1 w-32 animate-pulse rounded bg-primary/40" />
      </div>
    );
  }
  if (state.kind === "error") {
    return (
      <div className="space-y-3">
        <Badge tone="danger">실패</Badge>
        <p className="text-[13px] text-danger">{state.message}</p>
        <div className="flex gap-2">
          <Button size="sm">다시 구조화</Button>
          <Button size="sm" variant="outline">
            수동 입력으로 계속
          </Button>
        </div>
      </div>
    );
  }
  const d = state.data;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Badge tone="success">
          <Check className="mr-0.5 h-3 w-3" />
          완료
        </Badge>
        <span className="text-[11px] text-muted-foreground">검토 후 분석 실행</span>
      </div>
      <dl className="space-y-2 text-[13px]">
        <Row k="암종" v={d.cancerType} />
        <Row k="병기" v={d.stage} />
        <Row
          k="나이/성별"
          v={`${d.age ?? "—"} / ${d.sex === "M" ? "남" : d.sex === "F" ? "여" : "미상"}`}
        />
        <Row k="항암제" v={d.treatmentDrug} />
        <Row k="치료 목적" v={d.treatmentPurpose} />
        <Row k="병력" v={d.comorbidities.length ? d.comorbidities.join(", ") : "—"} />
      </dl>
      {d.missingFields.length > 0 && (
        <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-2">
          <AlertCircle className="mt-0.5 h-4 w-4 text-warning" />
          <div className="text-[12px] text-warning">누락 필드: {d.missingFields.join(", ")}</div>
        </div>
      )}
      <details className="mt-2 rounded border border-border bg-muted/40 text-[12px]">
        <summary className="cursor-pointer px-3 py-2 font-semibold text-muted-foreground">
          JSON 미리보기
        </summary>
        <pre className="code overflow-auto px-3 py-2 text-[11px] leading-relaxed">
          {JSON.stringify(d, null, 2)}
        </pre>
      </details>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-border/60 pb-1.5">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="font-semibold text-foreground">{v}</dd>
    </div>
  );
}
