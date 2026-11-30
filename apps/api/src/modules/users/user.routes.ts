import { hash } from "bcryptjs";
import { Router } from "express";
import { AppError } from "../../errors.js";
import { requireAdmin } from "../auth/auth.middleware.js";
import type { ManagedUserRow } from "./user.repository.js";
import { createUser, deleteUser, findManagedUserById, listUsers, updateUser } from "./user.repository.js";
import {
  userCreateSchema,
  userIdParameterSchema,
  userListQuerySchema,
  userUpdateSchema,
} from "./user.schemas.js";

export const userRouter = Router();
userRouter.use(requireAdmin);

const presentUser = (row: ManagedUserRow) => ({
  id: row.id,
  fullName: row.full_name,
  organization: row.organization,
  position: row.position,
  phone: row.phone,
  email: row.email,
  login: row.login,
  role: row.role,
  status: row.status,
  memberships: row.memberships,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

userRouter.get("/", async (request, response) => {
  const query = userListQuerySchema.parse(request.query);
  const users = await listUsers(query);
  response.json({ data: users.map(presentUser) });
});

userRouter.post("/", async (request, response) => {
  const input = userCreateSchema.parse(request.body);
  const passwordHash = await hash(input.password, 12);
  const user = await createUser(input, passwordHash);
  if (!user) throw new AppError(400, "INVALID_GROUP", "Одна из групп не найдена");
  response.status(201).json({ data: presentUser(user) });
});

userRouter.get("/:id", async (request, response) => {
  const { id } = userIdParameterSchema.parse(request.params);
  const user = await findManagedUserById(id);
  if (!user) throw new AppError(404, "USER_NOT_FOUND", "Пользователь не найден");
  response.json({ data: presentUser(user) });
});

userRouter.patch("/:id", async (request, response) => {
  const { id } = userIdParameterSchema.parse(request.params);
  const input = userUpdateSchema.parse(request.body);
  const passwordHash = input.password ? await hash(input.password, 12) : null;
  const result = await updateUser(id, input, passwordHash);
  if (result.kind === "not-found") {
    throw new AppError(404, "USER_NOT_FOUND", "Пользователь не найден");
  }
  if (result.kind === "admin-protected") {
    throw new AppError(403, "ADMIN_PROTECTED", "Единственного администратора нельзя изменить");
  }
  if (result.kind === "invalid-group") {
    throw new AppError(400, "INVALID_GROUP", "Одна из групп не найдена");
  }
  response.json({ data: presentUser(result.user) });
});

userRouter.delete("/:id", async (request, response) => {
  const { id } = userIdParameterSchema.parse(request.params);
  const result = await deleteUser(id);
  if (result === "not-found") {
    throw new AppError(404, "USER_NOT_FOUND", "Пользователь не найден");
  }
  if (result === "admin-protected") {
    throw new AppError(403, "ADMIN_PROTECTED", "Единственного администратора нельзя удалить");
  }
  response.status(204).send();
});
