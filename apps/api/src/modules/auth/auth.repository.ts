import { createHash } from "node:crypto";
import { pool } from "../../db/pool.js";

export interface UserRow {
  id: string;
  login: string;
  password_hash: string;
  full_name: string;
  role: UserRole;
  status: UserStatus;
}

export type UserRole = "ADMIN" | "OPERATOR" | "USER";
export type UserStatus = "ACTIVE" | "BLOCKED";

export interface AuthenticatedUser {
  id: string;
  login: string;
  fullName: string;
  role: UserRole;
  status: UserStatus;
}

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function findUserByLogin(login: string) {
  const result = await pool.query<UserRow>(
    `SELECT id, login, password_hash, full_name, role, status
     FROM users
     WHERE login = $1 AND deleted_at IS NULL`,
    [login],
  );
  return result.rows[0] ?? null;
}

export async function upsertAdmin(login: string, passwordHash: string) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<AuthenticatedUser>(
      `INSERT INTO users (login, password_hash, full_name, role, status)
       VALUES ($1, $2, $1, 'ADMIN', 'ACTIVE')
       ON CONFLICT (login) WHERE deleted_at IS NULL DO UPDATE
       SET password_hash = EXCLUDED.password_hash,
           role = 'ADMIN',
           status = 'ACTIVE'
       RETURNING id, login, full_name AS "fullName", role, status`,
      [login, passwordHash],
    );
    const user = result.rows[0]!;
    await client.query(
      `INSERT INTO user_groups (user_id, group_id, is_owner)
       SELECT $1, id, true FROM groups WHERE name = 'Общая'
       ON CONFLICT (user_id, group_id) DO UPDATE SET is_owner = true`,
      [user.id],
    );
    await client.query("COMMIT");
    return user;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function createSession(userId: string, token: string, expiresAt: Date) {
  await pool.query("DELETE FROM sessions WHERE expires_at <= now()");
  const result = await pool.query(
    `INSERT INTO sessions (user_id, token_hash, expires_at)
     SELECT id, $2, $3
     FROM users
     WHERE id = $1 AND status = 'ACTIVE' AND deleted_at IS NULL
     FOR SHARE`,
    [userId, hashSessionToken(token), expiresAt],
  );
  return result.rowCount === 1;
}

export async function findUserBySessionToken(token: string) {
  const result = await pool.query<AuthenticatedUser>(
    `SELECT u.id,
            u.login,
            u.full_name AS "fullName",
            u.role,
            u.status
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1
       AND s.expires_at > now()
       AND u.status = 'ACTIVE'
       AND u.deleted_at IS NULL`,
    [hashSessionToken(token)],
  );
  return result.rows[0] ?? null;
}

export async function deleteSession(token: string) {
  await pool.query("DELETE FROM sessions WHERE token_hash = $1", [hashSessionToken(token)]);
}

export async function deleteExpiredSessions() {
  const result = await pool.query("DELETE FROM sessions WHERE expires_at <= now()");
  return result.rowCount ?? 0;
}
