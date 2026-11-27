import { Router } from "express";
import { AppError } from "../../errors.js";
import type { AuthenticatedUser } from "../auth/auth.repository.js";
import { findFileByMeasurementId } from "../files/file.repository.js";
import { deleteObject } from "../files/object-storage.js";
import { presentMeasurement } from "./measurement.presenter.js";
import {
  createMeasurement,
  deleteMeasurement,
  findMeasurementById,
  listMeasurements,
  updateMeasurement,
} from "./measurement.repository.js";
import {
  idParameterSchema,
  measurementCreateSchema,
  measurementListQuerySchema,
  measurementUpdateSchema,
} from "./measurement.schemas.js";

export const measurementRouter = Router();

measurementRouter.get("/", async (request, response) => {
  const user = response.locals.user as AuthenticatedUser;
  const query = measurementListQuerySchema.parse(request.query);
  const result = await listMeasurements(query, user);
  response.json({
    data: result.rows.map(presentMeasurement),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total: result.total,
      totalPages: Math.ceil(result.total / query.pageSize),
    },
  });
});

measurementRouter.post("/", async (request, response) => {
  const user = response.locals.user as AuthenticatedUser;
  const input = measurementCreateSchema.parse(request.body);
  const result = await createMeasurement(input, user);
  if (result.kind === "forbidden") throw new AppError(403, "FORBIDDEN", "Нельзя создавать записи в этой группе");
  if (result.kind === "invalid-operator") throw new AppError(400, "INVALID_OPERATOR", "Оператор не состоит в выбранной группе");
  response.status(201).json({ data: presentMeasurement(result.measurement) });
});

measurementRouter.get("/:id", async (request, response) => {
  const { id } = idParameterSchema.parse(request.params);
  const user = response.locals.user as AuthenticatedUser;
  const measurement = await findMeasurementById(id, user);
  if (!measurement) throw new AppError(404, "MEASUREMENT_NOT_FOUND", "Запись не найдена");
  response.json({ data: presentMeasurement(measurement) });
});

measurementRouter.patch("/:id", async (request, response) => {
  const { id } = idParameterSchema.parse(request.params);
  const user = response.locals.user as AuthenticatedUser;
  const input = measurementUpdateSchema.parse(request.body);
  const result = await updateMeasurement(id, input, user);
  if (result.kind === "not-found") throw new AppError(404, "MEASUREMENT_NOT_FOUND", "Запись не найдена");
  if (result.kind === "forbidden") throw new AppError(403, "FORBIDDEN", "Эту запись нельзя изменить");
  if (result.kind === "invalid-group") throw new AppError(403, "FORBIDDEN", "Нельзя перенести запись в эту группу");
  if (result.kind === "invalid-operator") throw new AppError(400, "INVALID_OPERATOR", "Оператор не состоит в выбранной группе");
  response.json({ data: presentMeasurement(result.measurement) });
});

measurementRouter.delete("/:id", async (request, response) => {
  const { id } = idParameterSchema.parse(request.params);
  const user = response.locals.user as AuthenticatedUser;
  const measurement = await findMeasurementById(id, user);
  if (!measurement) throw new AppError(404, "MEASUREMENT_NOT_FOUND", "Запись не найдена");
  if (!measurement.can_delete) throw new AppError(403, "FORBIDDEN", "Эту запись нельзя удалить");
  const file = await findFileByMeasurementId(id);
  const deleted = await deleteMeasurement(id);
  if (!deleted) throw new AppError(404, "MEASUREMENT_NOT_FOUND", "Запись не найдена");

  if (file) {
    await deleteObject(file.object_key).catch((error: unknown) => {
      // The database remains the source of truth. A private orphaned object can be
      // cleaned up safely, while restoring a cascaded database record is not safe.
      console.error("Failed to remove orphaned object", error);
    });
  }
  response.status(204).send();
});
