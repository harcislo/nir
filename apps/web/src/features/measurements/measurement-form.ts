import { z } from "zod";
import type { Measurement, MeasurementInput } from "../../types";

const modeText = z.string().trim().max(255, "Не более 255 символов");

export const measurementFormSchema = z.object({
  groupId: z.string().uuid("Выберите группу"),
  operatorId: z.string(),
  sampleName: z.string().trim().min(1, "Укажите название образца").max(255),
  sampleNumber: z.string().trim().min(1, "Укажите номер образца").max(100),
  organization: z.string().max(255),
  customer: z.string().max(255),
  mode1: modeText,
  mode2: modeText,
  mode3: modeText,
  mode4: modeText,
  mode5: modeText,
  mode6: modeText,
  measurementDate: z.string().min(1, "Укажите дату измерения"),
  measurementTime: z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/, "Некорректное время"),
  isReference: z.boolean(),
  isRepair: z.boolean(),
});

export type MeasurementFormValues = z.infer<typeof measurementFormSchema>;

export const emptyMeasurementForm: MeasurementFormValues = {
  groupId: "",
  operatorId: "",
  sampleName: "",
  sampleNumber: "",
  organization: "",
  customer: "",
  mode1: "",
  mode2: "",
  mode3: "",
  mode4: "",
  mode5: "",
  mode6: "",
  measurementDate: "",
  measurementTime: "",
  isReference: false,
  isRepair: false,
};

export function measurementToForm(measurement: Measurement): MeasurementFormValues {
  return {
    groupId: measurement.group.id,
    operatorId: measurement.operator?.id ?? "",
    sampleName: measurement.sampleName,
    sampleNumber: measurement.sampleNumber,
    organization: measurement.organization ?? "",
    customer: measurement.customer ?? "",
    mode1: measurement.mode1 ?? "",
    mode2: measurement.mode2 ?? "",
    mode3: measurement.mode3 ?? "",
    mode4: measurement.mode4 ?? "",
    mode5: measurement.mode5 ?? "",
    mode6: measurement.mode6 ?? "",
    measurementDate: measurement.measurementDate,
    measurementTime: measurement.measurementTime?.slice(0, 5) ?? "",
    isReference: measurement.isReference,
    isRepair: measurement.isRepair,
  };
}

export function formToMeasurementInput(values: MeasurementFormValues): MeasurementInput {
  return {
    ...values,
    operatorId: values.operatorId || null,
    organization: values.organization || null,
    customer: values.customer || null,
    mode1: values.mode1 || null,
    mode2: values.mode2 || null,
    mode3: values.mode3 || null,
    mode4: values.mode4 || null,
    mode5: values.mode5 || null,
    mode6: values.mode6 || null,
    measurementTime: values.measurementTime || null,
  };
}
