import type { PoolClient, QueryResultRow } from "pg";
import { pool } from "../../db/pool.js";
import type {
  UserCreateInput,
  UserListQuery,
  UserMembershipInput,
  UserUpdateInput,
} from "./user.schemas.js";

export interface UserMembership {
  groupId: string;
  groupName: string;
  groupStatus: "ACTIVE" | "ARCHIVED";
  isOwner: boolean;
}

export interface ManagedUserRow extends QueryResultRow {
  id: string;
  full_name: string;
  organization: string | null;
  position: string | null;
  phone: string | null;
  email: string | null;
  login: string;
  role: "ADMIN" | "OPERATOR" | "USER";
  status: "ACTIVE" | "BLOCKED";
  created_at: Date;
  updated_at: Date;
  memberships: UserMembership[];
}

const userSelect = `
  u.id, u.full_name, u.organization, u.position, u.phone, u.email,
  u.login, u.role, u.status, u.created_at, u.updated_at,
  COALESCE(
    json_agg(
      json_build_object(
        'groupId', g.id,
        'groupName', g.name,
        'groupStatus', g.status,
        'isOwner', ug.is_owner
      ) ORDER BY g.name
    ) FILTER (WHERE g.id IS NOT NULL),
    '[]'::json
  ) AS memberships
`;

export async function listUsers(query: UserListQuery) {
  const values: unknown[] = [];
  const conditions = ["u.deleted_at IS NULL"];
  if (query.query) {
    values.push(query.query);
    conditions.push(
      `(u.full_name ILIKE '%' || $${values.length} || '%' OR u.login ILIKE '%' || $${values.length} || '%')`,
    );
  }
  if (query.role) {
    values.push(query.role);
    conditions.push(`u.role = $${values.length}`);
  }
  if (query.status) {
    values.push(query.status);
    conditions.push(`u.status = $${values.length}`);
  }
  const result = await pool.query<ManagedUserRow>(
    `SELECT ${userSelect}
     FROM users u
     LEFT JOIN user_groups ug ON ug.user_id = u.id
     LEFT JOIN groups g ON g.id = ug.group_id
     WHERE ${conditions.join(" AND ")}
     GROUP BY u.id
     ORDER BY (u.role = 'ADMIN') DESC, u.full_name, u.login`,
    values,
  );
  return result.rows;
}

export async function findManagedUserById(id: string, client: PoolClient | null = null) {
  const executor = client ?? pool;
  const result = await executor.query<ManagedUserRow>(
    `SELECT ${userSelect}
     FROM users u
     LEFT JOIN user_groups ug ON ug.user_id = u.id
     LEFT JOIN groups g ON g.id = ug.group_id
     WHERE u.id = $1 AND u.deleted_at IS NULL
     GROUP BY u.id`,
    [id],
  );
  return result.rows[0] ?? null;
}

async function replaceMemberships(
  client: PoolClient,
  userId: string,
  memberships: UserMembershipInput[],
) {
  if (memberships.length > 0) {
    const groupIds = memberships.map((membership) => membership.groupId);
    const groups = await client.query<{ id: string }>(
      `SELECT id FROM groups WHERE id = ANY($1::uuid[])`,
      [groupIds],
    );
    if (groups.rowCount !== groupIds.length) return false;
  }

  await client.query("DELETE FROM user_groups WHERE user_id = $1", [userId]);
  for (const membership of memberships) {
    await client.query(
      `INSERT INTO user_groups (user_id, group_id, is_owner) VALUES ($1, $2, $3)`,
      [userId, membership.groupId, membership.isOwner],
    );
  }
  return true;
}

export async function createUser(input: UserCreateInput, passwordHash: string) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ id: string }>(
      `INSERT INTO users (
         full_name, organization, position, phone, email, login,
         password_hash, role, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [
        input.fullName,
        input.organization ?? null,
        input.position ?? null,
        input.phone ?? null,
        input.email || null,
        input.login,
        passwordHash,
        input.role,
        input.status,
      ],
    );
    const id = result.rows[0]!.id;
    if (!(await replaceMemberships(client, id, input.memberships))) {
      await client.query("ROLLBACK");
      return null;
    }
    const user = await findManagedUserById(id, client);
    await client.query("COMMIT");
    return user;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

const updateColumnByField = {
  fullName: "full_name",
  organization: "organization",
  position: "position",
  phone: "phone",
  email: "email",
  login: "login",
  role: "role",
  status: "status",
} as const;

export async function updateUser(
  id: string,
  input: UserUpdateInput,
  passwordHash: string | null,
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query<{ role: string }>(
      "SELECT role FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE",
      [id],
    );
    if (current.rowCount === 0) {
      await client.query("ROLLBACK");
      return { kind: "not-found" as const };
    }
    if (current.rows[0]!.role === "ADMIN") {
      await client.query("ROLLBACK");
      return { kind: "admin-protected" as const };
    }

    const assignments: string[] = [];
    const values: unknown[] = [];
    for (const [field, column] of Object.entries(updateColumnByField)) {
      const value = input[field as keyof typeof updateColumnByField];
      if (value === undefined) continue;
      values.push(field === "email" ? value || null : value);
      assignments.push(`${column} = $${values.length}`);
    }
    if (passwordHash) {
      values.push(passwordHash);
      assignments.push(`password_hash = $${values.length}`);
    }
    if (assignments.length > 0) {
      values.push(id);
      await client.query(
        `UPDATE users SET ${assignments.join(", ")} WHERE id = $${values.length}`,
        values,
      );
    }
    if (input.memberships && !(await replaceMemberships(client, id, input.memberships))) {
      await client.query("ROLLBACK");
      return { kind: "invalid-group" as const };
    }
    if (input.status === "BLOCKED") {
      await client.query("DELETE FROM sessions WHERE user_id = $1", [id]);
    }
    const user = await findManagedUserById(id, client);
    await client.query("COMMIT");
    return { kind: "updated" as const, user: user! };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteUser(id: string) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ role: string }>(
      "SELECT role FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE",
      [id],
    );
    const user = rows[0];
    if (!user || user.role === "ADMIN") {
      await client.query("ROLLBACK");
      return user ? "admin-protected" : "not-found";
    }

    await client.query("UPDATE users SET deleted_at = now(), status = 'BLOCKED' WHERE id = $1", [id]);
    await client.query("DELETE FROM sessions WHERE user_id = $1", [id]);
    await client.query("DELETE FROM user_groups WHERE user_id = $1", [id]);
    await client.query("COMMIT");
    return "deleted";
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
