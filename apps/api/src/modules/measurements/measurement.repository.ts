import type { QueryResultRow } from "pg";
import { pool } from "../../db/pool.js";
import type { AuthenticatedUser } from "../auth/auth.repository.js";
import type {
  MeasurementCreateInput,
  MeasurementListQuery,
  MeasurementUpdateInput,
} from "./measurement.schemas.js";

export interface MeasurementRow extends QueryResultRow {
  id: string;
  sample_name: string;
  sample_number: string;
  organization: string | null;
  customer: string | null;
  mode1: string | null;
  mode2: string | null;
  mode3: string | null;
  mode4: string | null;
  mode5: string | null;
  mode6: string | null;
  measurement_date: string | Date;
  measurement_time: string | null;
  is_reference: boolean;
  is_repair: boolean;
  created_at: Date;
  updated_at: Date;
  group_id: string;
  group_name: string;
  created_by: string;
  creator_name: string;
  operator_id: string | null;
  operator_name: string | null;
  operator_deleted: boolean;
  file_id: string | null;
  file_original_name: string | null;
  file_size: number | null;
  can_edit: boolean;
  can_delete: boolean;
}

const selectColumns = `
  m.id, m.sample_name, m.sample_number, m.organization, m.customer,
  m.mode1, m.mode2, m.mode3, m.mode4, m.mode5, m.mode6,
  m.measurement_date, m.measurement_time,
  m.is_reference, m.is_repair, m.created_at, m.updated_at,
  m.group_id, g.name AS group_name,
  m.created_by, creator.full_name AS creator_name,
  m.operator_id, operator.full_name AS operator_name,
  operator.deleted_at IS NOT NULL AS operator_deleted,
  f.id AS file_id, f.original_name AS file_original_name, f.size AS file_size,
  (
    $2 = 'ADMIN'
    OR EXISTS (
      SELECT 1 FROM user_groups owner_membership
      WHERE owner_membership.group_id = m.group_id
        AND owner_membership.user_id = $1
        AND owner_membership.is_owner
    )
    OR ($2 = 'OPERATOR' AND m.created_by = $1)
  ) AS can_edit,
  (
    $2 = 'ADMIN'
    OR EXISTS (
      SELECT 1 FROM user_groups owner_membership
      WHERE owner_membership.group_id = m.group_id
        AND owner_membership.user_id = $1
        AND owner_membership.is_owner
    )
  ) AS can_delete
`;

const joins = `
  JOIN groups g ON g.id = m.group_id
  JOIN users creator ON creator.id = m.created_by
  LEFT JOIN users operator ON operator.id = m.operator_id
  LEFT JOIN files f ON f.measurement_id = m.id
`;

const visibilityCondition = `(
  $2 = 'ADMIN'
  OR EXISTS (
    SELECT 1 FROM user_groups visible_membership
    WHERE visible_membership.group_id = m.group_id
      AND visible_membership.user_id = $1
  )
)`;

const measurementSortColumns: Record<MeasurementListQuery["sortBy"], string> = {
  measurementDate: "m.measurement_date",
  measurementTime: "m.measurement_time",
  sampleName: "m.sample_name",
  sampleNumber: "m.sample_number",
  group: "g.name",
  creator: "creator.full_name",
  organization: "m.organization",
  customer: "m.customer",
  mode1: "m.mode1",
  mode2: "m.mode2",
  mode3: "m.mode3",
  mode4: "m.mode4",
  mode5: "m.mode5",
  mode6: "m.mode6",
  isReference: "m.is_reference",
  isRepair: "m.is_repair",
};

const chronologicalOrder = [
  ["m.measurement_date", "DESC"],
  ["m.measurement_time", "DESC NULLS LAST"],
  ["m.created_at", "DESC"],
  ["m.id", "DESC"],
] as const;

export async function listMeasurements(query: MeasurementListQuery, user: AuthenticatedUser) {
  const conditions: string[] = [visibilityCondition];
  const values: unknown[] = [user.id, user.role];
  const add = (condition: string, value: unknown) => {
    values.push(value);
    conditions.push(condition.replace("?", `$${values.length}`));
  };

  if (query.dateFrom) add("m.measurement_date >= ?", query.dateFrom);
  if (query.dateTo) add("m.measurement_date <= ?", query.dateTo);
  if (query.sampleName) add("m.sample_name ILIKE '%' || ? || '%'", query.sampleName);
  if (query.sampleNumber) add("m.sample_number ILIKE '%' || ? || '%'", query.sampleNumber);
  if (query.organization) add("m.organization ILIKE '%' || ? || '%'", query.organization);
  if (query.customer) add("m.customer ILIKE '%' || ? || '%'", query.customer);
  if (query.mode1) add("m.mode1 ILIKE '%' || ? || '%'", query.mode1);
  if (query.mode2) add("m.mode2 ILIKE '%' || ? || '%'", query.mode2);
  if (query.mode3) add("m.mode3 ILIKE '%' || ? || '%'", query.mode3);
  if (query.mode4) add("m.mode4 ILIKE '%' || ? || '%'", query.mode4);
  if (query.mode5) add("m.mode5 ILIKE '%' || ? || '%'", query.mode5);
  if (query.mode6) add("m.mode6 ILIKE '%' || ? || '%'", query.mode6);
  if (query.isReference !== undefined) add("m.is_reference = ?", query.isReference);
  if (query.isRepair !== undefined) add("m.is_repair = ?", query.isRepair);
  if (query.groupId) add("m.group_id = ?", query.groupId);
  if (query.creatorId) add("m.created_by = ?", query.creatorId);
  if (query.operatorId) add("m.operator_id = ?", query.operatorId);
  if (query.hasFile !== undefined) conditions.push(query.hasFile ? "f.id IS NOT NULL" : "f.id IS NULL");

  const where = `WHERE ${conditions.join(" AND ")}`;
  const sortColumn = measurementSortColumns[query.sortBy];
  const sortDirection = query.sortDirection === "asc" ? "ASC" : "DESC";
  const orderBy = [
    `${sortColumn} ${sortDirection}${query.sortBy === "measurementDate" ? "" : " NULLS LAST"}`,
    ...chronologicalOrder
      .filter(([column]) => column !== sortColumn)
      .map(([column, direction]) => `${column} ${direction}`),
  ].join(", ");
  const filterValues = [...values];
  values.push(query.pageSize, (query.page - 1) * query.pageSize);
  const limitParameter = `$${values.length - 1}`;
  const offsetParameter = `$${values.length}`;
  const [rowsResult, countResult] = await Promise.all([
    pool.query<MeasurementRow>(
      `SELECT ${selectColumns}
       FROM measurements m ${joins} ${where}
       ORDER BY ${orderBy}
       LIMIT ${limitParameter} OFFSET ${offsetParameter}`,
      values,
    ),
    pool.query<{ total: string }>(
      `SELECT count(*) AS total FROM measurements m ${joins} ${where}`,
      filterValues,
    ),
  ]);
  return { rows: rowsResult.rows, total: Number(countResult.rows[0]?.total ?? 0) };
}

export async function findMeasurementById(id: string, user: AuthenticatedUser) {
  const result = await pool.query<MeasurementRow>(
    `SELECT ${selectColumns}
     FROM measurements m ${joins}
     WHERE m.id = $3 AND ${visibilityCondition}`,
    [user.id, user.role, id],
  );
  return result.rows[0] ?? null;
}

export async function canCreateMeasurementInGroup(groupId: string, user: AuthenticatedUser) {
  const result = await pool.query<{ allowed: boolean }>(
    `SELECT (
       $2 = 'ADMIN'
       OR EXISTS (
         SELECT 1 FROM user_groups ug
         WHERE ug.group_id = g.id AND ug.user_id = $1
           AND (ug.is_owner OR $2 = 'OPERATOR')
       )
     ) AS allowed
     FROM groups g
     WHERE g.id = $3 AND g.status = 'ACTIVE'`,
    [user.id, user.role, groupId],
  );
  return result.rows[0]?.allowed ?? false;
}

async function isValidOperator(groupId: string, operatorId: string) {
  const result = await pool.query(
    `SELECT 1 FROM users u
     WHERE u.id = $2 AND u.status = 'ACTIVE'
       AND (u.role = 'ADMIN' OR EXISTS (
         SELECT 1 FROM user_groups ug WHERE ug.user_id = u.id AND ug.group_id = $1
       ))`,
    [groupId, operatorId],
  );
  return result.rowCount === 1;
}

export async function createMeasurement(input: MeasurementCreateInput, user: AuthenticatedUser) {
  const operatorId = input.operatorId ?? user.id;
  if (!(await canCreateMeasurementInGroup(input.groupId, user))) return { kind: "forbidden" as const };
  if (!(await isValidOperator(input.groupId, operatorId))) return { kind: "invalid-operator" as const };
  const result = await pool.query<{ id: string }>(
    `INSERT INTO measurements (
       group_id, created_by, operator_id,
       sample_name, sample_number, organization, customer,
       mode1, mode2, mode3, mode4, mode5, mode6,
       measurement_date, measurement_time, is_reference, is_repair
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
     RETURNING id`,
    [input.groupId, user.id, operatorId, input.sampleName, input.sampleNumber,
      input.organization ?? null, input.customer ?? null,
      input.mode1 ?? null, input.mode2 ?? null, input.mode3 ?? null,
      input.mode4 ?? null, input.mode5 ?? null, input.mode6 ?? null, input.measurementDate,
      input.measurementTime ?? null, input.isReference, input.isRepair],
  );
  return { kind: "created" as const, measurement: (await findMeasurementById(result.rows[0]!.id, user))! };
}

const updateColumnByField: Record<keyof MeasurementUpdateInput, string> = {
  groupId: "group_id",
  operatorId: "operator_id",
  sampleName: "sample_name",
  sampleNumber: "sample_number",
  organization: "organization",
  customer: "customer",
  mode1: "mode1",
  mode2: "mode2",
  mode3: "mode3",
  mode4: "mode4",
  mode5: "mode5",
  mode6: "mode6",
  measurementDate: "measurement_date",
  measurementTime: "measurement_time",
  isReference: "is_reference",
  isRepair: "is_repair",
};

export async function updateMeasurement(id: string, input: MeasurementUpdateInput, user: AuthenticatedUser) {
  const current = await findMeasurementById(id, user);
  if (!current) return { kind: "not-found" as const };
  if (!current.can_edit) return { kind: "forbidden" as const };
  const targetGroupId = input.groupId ?? current.group_id;
  if (input.groupId && input.groupId !== current.group_id
      && !(await canCreateMeasurementInGroup(targetGroupId, user))) {
    return { kind: "invalid-group" as const };
  }
  const targetOperatorId = input.operatorId === undefined ? current.operator_id : input.operatorId;
  const operatorNeedsValidation = input.operatorId !== undefined
    || (targetGroupId !== current.group_id && !current.operator_deleted);
  if (operatorNeedsValidation && targetOperatorId && !(await isValidOperator(targetGroupId, targetOperatorId))) {
    return { kind: "invalid-operator" as const };
  }
  const entries = Object.entries(input) as [keyof MeasurementUpdateInput, unknown][];
  const values = entries.map(([, value]) => value);
  const assignments = entries.map(([field], index) => `${updateColumnByField[field]} = $${index + 1}`);
  values.push(id);
  await pool.query(`UPDATE measurements SET ${assignments.join(", ")} WHERE id = $${values.length}`, values);
  return { kind: "updated" as const, measurement: (await findMeasurementById(id, user))! };
}

export async function deleteMeasurement(id: string) {
  const result = await pool.query("DELETE FROM measurements WHERE id = $1", [id]);
  return result.rowCount === 1;
}
