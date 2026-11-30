import type { QueryResultRow } from "pg";
import { pool } from "../../db/pool.js";
import type { AuthenticatedUser } from "../auth/auth.repository.js";
import type {
  GroupCreateInput,
  GroupListQuery,
  GroupUpdateInput,
} from "./group.schemas.js";

export interface GroupRow extends QueryResultRow {
  id: string;
  name: string;
  description: string | null;
  status: "ACTIVE" | "ARCHIVED";
  created_at: Date;
  updated_at: Date;
  member_count: string;
  is_owner: boolean;
}

export interface GroupMemberRow extends QueryResultRow {
  id: string;
  full_name: string;
  login: string;
  role: "ADMIN" | "OPERATOR" | "USER";
  status: "ACTIVE" | "BLOCKED";
  is_owner: boolean;
}

const groupSelect = `
  g.id, g.name, g.description, g.status, g.created_at, g.updated_at,
  (SELECT count(*) FROM user_groups ugc WHERE ugc.group_id = g.id) AS member_count,
  EXISTS (
    SELECT 1 FROM user_groups ugo
    WHERE ugo.group_id = g.id AND ugo.user_id = $1 AND ugo.is_owner
  ) AS is_owner
`;

export async function listGroups(user: AuthenticatedUser, query: GroupListQuery) {
  const values: unknown[] = [user.id];
  const conditions: string[] = [];
  if (user.role !== "ADMIN") {
    conditions.push(
      `EXISTS (SELECT 1 FROM user_groups ug WHERE ug.group_id = g.id AND ug.user_id = $1)`,
    );
  }
  if (query.query) {
    values.push(query.query);
    conditions.push(`g.name ILIKE '%' || $${values.length} || '%'`);
  }
  if (query.status) {
    values.push(query.status);
    conditions.push(`g.status = $${values.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const result = await pool.query<GroupRow>(
    `SELECT ${groupSelect}
     FROM groups g
     ${where}
     ORDER BY g.status, g.name`,
    values,
  );
  return result.rows;
}

export async function findGroupById(id: string, userId: string) {
  const result = await pool.query<GroupRow>(
    `SELECT ${groupSelect}
     FROM groups g
     WHERE g.id = $2`,
    [userId, id],
  );
  return result.rows[0] ?? null;
}

export async function listGroupMembers(groupId: string) {
  const result = await pool.query<GroupMemberRow>(
    `SELECT u.id, u.full_name, u.login, u.role, u.status, ug.is_owner
     FROM user_groups ug
     JOIN users u ON u.id = ug.user_id
     WHERE ug.group_id = $1
     ORDER BY ug.is_owner DESC, u.full_name, u.login`,
    [groupId],
  );
  return result.rows;
}

export async function createGroup(input: GroupCreateInput, adminId: string) {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO groups (name, description, status)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [input.name, input.description ?? null, input.status],
  );
  return findGroupById(result.rows[0]!.id, adminId);
}

const updateColumnByField: Record<keyof GroupUpdateInput, string> = {
  name: "name",
  description: "description",
  status: "status",
};

export async function updateGroup(id: string, input: GroupUpdateInput, userId: string) {
  const entries = Object.entries(input) as [keyof GroupUpdateInput, unknown][];
  const assignments = entries.map(
    ([field], index) => `${updateColumnByField[field]} = $${index + 1}`,
  );
  const values = entries.map(([, value]) => value ?? null);
  values.push(id);
  const result = await pool.query(
    `UPDATE groups SET ${assignments.join(", ")} WHERE id = $${values.length}`,
    values,
  );
  if (result.rowCount === 0) return null;
  return findGroupById(id, userId);
}

export async function addGroupMember(groupId: string, userId: string, isOwner: boolean) {
  const result = await pool.query(
    `INSERT INTO user_groups (user_id, group_id, is_owner)
     SELECT u.id, g.id, $3
     FROM users u
     CROSS JOIN groups g
     WHERE u.id = $1 AND g.id = $2 AND u.deleted_at IS NULL
     FOR SHARE OF u
     ON CONFLICT (user_id, group_id) DO UPDATE SET is_owner = EXCLUDED.is_owner`,
    [userId, groupId, isOwner],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function updateGroupMember(groupId: string, userId: string, isOwner: boolean) {
  const result = await pool.query(
    `UPDATE user_groups SET is_owner = $3 WHERE group_id = $1 AND user_id = $2`,
    [groupId, userId, isOwner],
  );
  return result.rowCount === 1;
}

export async function removeGroupMember(groupId: string, userId: string) {
  const result = await pool.query(
    `DELETE FROM user_groups WHERE group_id = $1 AND user_id = $2`,
    [groupId, userId],
  );
  return result.rowCount === 1;
}
