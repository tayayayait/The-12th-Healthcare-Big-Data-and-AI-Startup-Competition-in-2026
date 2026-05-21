import { z } from "zod";

export const UNKNOWN_VALUE = "확실한 정보 없음" as const;

export const patientSexSchema = z.enum(["M", "F", "unknown"]);
export const requiredPatientSexSchema = z.enum(["M", "F"]);

export const knownPatientStageSchema = z.enum([
  "I",
  "II",
  "III",
  "IV",
  "BCLC A",
  "BCLC B",
  "BCLC C",
]);
export const patientStageSchema = z.union([knownPatientStageSchema, z.literal(UNKNOWN_VALUE)]);
export const patientStageInputSchema = z.string().trim().pipe(patientStageSchema);

export const missingPatientFieldSchema = z.enum([
  "age",
  "sex",
  "cancerType",
  "diagnosisCode",
  "stage",
  "treatmentDrug",
  "treatmentDrugs",
]);

export const normalizedCancerTypeSchema = z.literal("hepatocellular_carcinoma");

export const patientInputCancerTypeSchema = z
  .string()
  .trim()
  .pipe(z.enum(["liver_cancer", "hepatocellular_carcinoma"]))
  .transform(() => "hepatocellular_carcinoma" as const);

export const treatmentPurposeSchema = z.enum([
  "first_line",
  "second_line",
  "maintenance",
  "palliative",
]);

export const sourceTextSchema = z
  .string()
  .trim()
  .min(20, "임상 메모는 Gemini 구조화를 위해 20자 이상이어야 합니다.")
  .max(4000, "임상 메모는 4000자 이하여야 합니다.");

export const patientAgeSchema = z.preprocess(
  (value) => {
    if (typeof value === "string") {
      const trimmed = value.trim();
      return trimmed === "" ? undefined : Number(trimmed);
    }
    return value;
  },
  z.number().int().min(0, "나이는 0 이상이어야 합니다.").max(120, "나이는 120 이하여야 합니다."),
);

export const treatmentDrugNameSchema = z
  .string()
  .trim()
  .min(1, "항암제명은 필수 항목입니다.")
  .max(120, "항암제명은 120자 이하여야 합니다.");

export const treatmentDrugsSchema = z.array(treatmentDrugNameSchema).min(1);

export const patientInputFormSchema = z
  .object({
    sourceText: sourceTextSchema,
    cancerType: patientInputCancerTypeSchema,
    stage: patientStageInputSchema.refine((stage) => stage !== UNKNOWN_VALUE, {
      message: "병기는 필수 항목입니다. I, II, III, IV 또는 BCLC 병기를 선택하세요.",
    }),
    age: patientAgeSchema,
    sex: requiredPatientSexSchema,
    treatmentDrug: treatmentDrugNameSchema,
    treatmentPurpose: treatmentPurposeSchema.default("first_line"),
  })
  .transform(({ treatmentDrug, ...data }) => ({
    ...data,
    treatmentDrugs: [treatmentDrug],
  }));

export const structurePatientPayloadSchema = z.object({
  sourceText: sourceTextSchema,
  manual: z
    .object({
      age: patientAgeSchema.nullable().optional(),
      sex: patientSexSchema.optional(),
      cancerType: patientInputCancerTypeSchema.optional(),
      stage: patientStageInputSchema.optional(),
      treatmentDrugs: treatmentDrugsSchema.optional(),
    })
    .optional(),
});

export const structuredTreatmentDrugSchema = z.object({
  rawName: treatmentDrugNameSchema,
  normalizedName: z.string().trim().min(1).nullable().optional(),
  rxcui: z.string().trim().min(1).nullable().optional(),
  gnlNmCd: z.string().trim().min(1).nullable().optional(),
  gnlNm: z.string().trim().min(1).nullable().optional(),
  meftDivNo: z.string().trim().min(1).nullable().optional(),
  divNm: z.string().trim().min(1).nullable().optional(),
});

export const structuredPatientSchema = z.object({
  age: patientAgeSchema.nullable(),
  sex: patientSexSchema,
  cancerType: z.union([normalizedCancerTypeSchema, z.literal(UNKNOWN_VALUE)]),
  diagnosisCode: z.string().trim().min(1).nullable().optional(),
  stage: patientStageSchema,
  treatmentDrugs: z.array(structuredTreatmentDrugSchema),
  comorbidities: z.array(z.string().trim().min(1)).default([]),
  missingFields: z.array(missingPatientFieldSchema).default([]),
});

export type PatientSex = z.output<typeof patientSexSchema>;
export type PatientStage = z.output<typeof patientStageSchema>;
export type TreatmentPurpose = z.output<typeof treatmentPurposeSchema>;
export type PatientInputFormInput = z.input<typeof patientInputFormSchema>;
export type PatientInputForm = z.output<typeof patientInputFormSchema>;
export type StructurePatientPayload = z.input<typeof structurePatientPayloadSchema>;
export type ParsedStructurePatientPayload = z.output<typeof structurePatientPayloadSchema>;
export type StructuredPatientResult = z.output<typeof structuredPatientSchema>;

export const parsePatientInputForm = (data: unknown): PatientInputForm =>
  patientInputFormSchema.parse(data);

export const parseStructurePatientPayload = (data: unknown): ParsedStructurePatientPayload =>
  structurePatientPayloadSchema.parse(data);

export const parseStructuredPatient = (data: unknown): StructuredPatientResult =>
  structuredPatientSchema.parse(data);
