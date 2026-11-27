import { Router } from "express";
import { AppError } from "../../errors.js";
import type { AuthenticatedUser } from "../auth/auth.repository.js";
import { requireAdmin } from "../auth/auth.middleware.js";
import {
  addGroupMember,
  createGroup,
  findGroupById,
  listGroupMembers,
  listGroups,
  removeGroupMember,
  updateGroup,
  updateGroupMember,
} from "./group.repository.js";
import type { GroupRow } from "./group.repository.js";
import {
  groupCreateSchema,
  groupIdParameterSchema,
  groupListQuerySchema,
  groupMemberCreateSchema,
  groupMemberParameterSchema,
  groupMemberUpdateSchema,
  groupUpdateSchema,
} from "./group.schemas.js";

export const groupRouter = Router();

const presentGroup = (row: GroupRow) => ({
  id: row.id,
  name: row.name,
  description: row.description,
  status: row.status,
  memberCount: Number(row.member_count),
  isOwner: row.is_owner,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const presentMember = (row: Awaited<ReturnType<typeof listGroupMembers>>[number]) => ({
  id: row.id,
  fullName: row.full_name,
  login: row.login,
  role: row.role,
  status: row.status,
  isOwner: row.is_owner,
});

groupRouter.get("/", async (request, response) => {
  const user = response.locals.user as AuthenticatedUser;
  const query = groupListQuerySchema.parse(request.query);
  const rows = await listGroups(user, query);
  response.json({ data: rows.map(presentGroup) });
});

groupRouter.post("/", requireAdmin, async (request, response) => {
  const user = response.locals.user as AuthenticatedUser;
  const input = groupCreateSchema.parse(request.body);
  const group = await createGroup(input, user.id);
  response.status(201).json({ data: presentGroup(group!) });
});

groupRouter.get("/:id", requireAdmin, async (request, response) => {
  const user = response.locals.user as AuthenticatedUser;
  const { id } = groupIdParameterSchema.parse(request.params);
  const group = await findGroupById(id, user.id);
  if (!group) throw new AppError(404, "GROUP_NOT_FOUND", "Группа не найдена");
  const members = await listGroupMembers(id);
  response.json({ data: { ...presentGroup(group), members: members.map(presentMember) } });
});

groupRouter.patch("/:id", requireAdmin, async (request, response) => {
  const user = response.locals.user as AuthenticatedUser;
  const { id } = groupIdParameterSchema.parse(request.params);
  const input = groupUpdateSchema.parse(request.body);
  const group = await updateGroup(id, input, user.id);
  if (!group) throw new AppError(404, "GROUP_NOT_FOUND", "Группа не найдена");
  response.json({ data: presentGroup(group) });
});

groupRouter.post("/:id/members", requireAdmin, async (request, response) => {
  const { id } = groupIdParameterSchema.parse(request.params);
  const input = groupMemberCreateSchema.parse(request.body);
  const added = await addGroupMember(id, input.userId, input.isOwner);
  if (!added) throw new AppError(404, "GROUP_OR_USER_NOT_FOUND", "Группа или пользователь не найдены");
  response.status(201).json({ data: { userId: input.userId, isOwner: input.isOwner } });
});

groupRouter.patch("/:id/members/:userId", requireAdmin, async (request, response) => {
  const { id, userId } = groupMemberParameterSchema.parse(request.params);
  const input = groupMemberUpdateSchema.parse(request.body);
  const updated = await updateGroupMember(id, userId, input.isOwner);
  if (!updated) throw new AppError(404, "MEMBERSHIP_NOT_FOUND", "Участник группы не найден");
  response.json({ data: { userId, isOwner: input.isOwner } });
});

groupRouter.delete("/:id/members/:userId", requireAdmin, async (request, response) => {
  const { id, userId } = groupMemberParameterSchema.parse(request.params);
  const removed = await removeGroupMember(id, userId);
  if (!removed) throw new AppError(404, "MEMBERSHIP_NOT_FOUND", "Участник группы не найден");
  response.status(204).send();
});
