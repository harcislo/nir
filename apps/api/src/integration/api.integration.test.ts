import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../app.js";
import { config } from "../config.js";
import { pool } from "../db/pool.js";
import { findUserByLogin, upsertAdmin } from "../modules/auth/auth.repository.js";
import { deleteObject } from "../modules/files/object-storage.js";

const databaseDescribe = process.env.RUN_DB_TESTS === "true" ? describe : describe.skip;
const storageIt = process.env.RUN_STORAGE_TESTS === "true" ? it : it.skip;
const suffix = randomUUID().slice(0, 8);
const login = `integration-${suffix}`;
const password = "Integration_password_2026!";
const sampleNumber = `IT-${suffix}`;
const sortingSampleNumber = `SORT-${suffix}`;
const modesSampleNumber = `MODES-${suffix}`;
const permissionsSampleNumber = `PERMISSIONS-${suffix}`;
const permissionsGroupName = `Permissions ${suffix}`;
const deletionGroupName = `User deletion ${suffix}`;

databaseDescribe("API with PostgreSQL", () => {
  const agent = request.agent(app);
  let measurementId = "";
  let groupId = "";

  beforeAll(async () => {
    await upsertAdmin(login, await hash(password, 4));
    const group = await pool.query<{ id: string }>("SELECT id FROM groups WHERE name = 'Общая'");
    groupId = group.rows[0]!.id;
  });

  it("serves liveness, OpenAPI JSON and Swagger UI", async () => {
    const live = await request(app).get("/health/live");
    expect(live.status).toBe(200);
    expect(live.body).toEqual({ status: "ok" });

    const openapi = await request(app).get("/api/openapi.json");
    expect(openapi.status).toBe(200);
    expect(openapi.body.openapi).toBe("3.1.0");

    const swagger = await request(app).get("/api/docs/");
    expect(swagger.status).toBe(200);
    expect(swagger.text).toContain("Swagger UI");
  });

  storageIt("reports readiness when PostgreSQL and Object Storage are available", async () => {
    const response = await request(app).get("/health/ready");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: "ready",
      checks: { database: "ok", objectStorage: "ok" },
    });
  });

  afterAll(async () => {
    const files = await pool.query<{ object_key: string }>(
      `SELECT f.object_key
       FROM files f
       JOIN measurements m ON m.id = f.measurement_id
       WHERE m.sample_number = $1`,
      [sampleNumber],
    );
    for (const file of files.rows) {
      await deleteObject(file.object_key).catch(() => undefined);
    }
    await pool.query("DELETE FROM measurements WHERE sample_number = $1", [sampleNumber]);
    await pool.query("DELETE FROM measurements WHERE sample_number = $1", [sortingSampleNumber]);
    await pool.query("DELETE FROM measurements WHERE sample_number = $1", [modesSampleNumber]);
    await pool.query("DELETE FROM measurements WHERE sample_number = $1", [permissionsSampleNumber]);
    await pool.query("DELETE FROM users WHERE login LIKE $1", [`permissions-${suffix}-%`]);
    await pool.query("DELETE FROM groups WHERE name = $1", [permissionsGroupName]);
    await pool.query("DELETE FROM groups WHERE name = $1", [deletionGroupName]);
    await pool.query("DELETE FROM users WHERE login = $1", [login]);
    await pool.end();
  });

  it("rejects an unauthenticated API request", async () => {
    const response = await request(app).get("/api/measurements");
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("logs the administrator in and returns the current session", async () => {
    const loginResponse = await agent.post("/api/auth/login").send({ login, password });
    expect(loginResponse.status).toBe(200);
    expect(loginResponse.headers["set-cookie"]?.[0]).toContain("HttpOnly");

    const meResponse = await agent.get("/api/auth/me");
    expect(meResponse.status).toBe(200);
    expect(meResponse.body.data.login).toBe(login);
  });

  it("creates a measurement without a file", async () => {
    const response = await agent.post("/api/measurements").send({
      groupId,
      sampleName: "Интеграционный образец",
      sampleNumber,
      organization: "Тестовая организация",
      customer: "Тестовый заказчик",
      measurementDate: "2026-09-21",
      measurementTime: "13:20",
      isReference: false,
      isRepair: false,
    });

    expect(response.status).toBe(201);
    expect(response.body.data.sampleNumber).toBe(sampleNumber);
    expect(response.body.data.measurementDate).toBe("2026-09-21");
    expect(response.body.data.file).toBeNull();
    expect(response.body.data).toMatchObject({
      mode1: null, mode2: null, mode3: null, mode4: null, mode5: null, mode6: null,
    });
    measurementId = response.body.data.id;
  });

  it("filters and paginates measurements", async () => {
    const response = await agent
      .get("/api/measurements")
      .query({ sampleNumber: suffix, page: 1, pageSize: 20 });

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.pagination.total).toBe(1);
  });

  it("sorts the filtered measurement list before selecting a page", async () => {
    const sampleNames = Array.from({ length: 21 }, (_, index) => String(index + 1).padStart(2, "0"));
    await pool.query(
      `INSERT INTO measurements (group_id, created_by, sample_name, sample_number, measurement_date)
       SELECT $1, users.id, samples.name, $2, DATE '2026-09-01' + samples.position::int
       FROM users CROSS JOIN unnest($3::text[]) WITH ORDINALITY AS samples(name, position)
       WHERE users.login = $4`,
      [groupId, sortingSampleNumber, sampleNames, login],
    );

    const query = { sampleNumber: sortingSampleNumber, pageSize: 20, sortBy: "sampleName" };
    const [ascending, secondPage, descending] = await Promise.all([
      agent.get("/api/measurements").query({ ...query, sortDirection: "asc" }),
      agent.get("/api/measurements").query({ ...query, sortDirection: "asc", page: 2 }),
      agent.get("/api/measurements").query({ ...query, sortDirection: "desc" }),
    ]);

    expect(ascending.status).toBe(200);
    expect(ascending.body.pagination.total).toBe(21);
    expect(ascending.body.data.map((row: { sampleName: string }) => row.sampleName)).toEqual(sampleNames.slice(0, 20));
    expect(secondPage.status).toBe(200);
    expect(secondPage.body.data).toMatchObject([{ sampleName: "21" }]);
    expect(descending.status).toBe(200);
    expect(descending.body.data[0].sampleName).toBe("21");
  });

  it("stores, filters, sorts and clears optional text modes", async () => {
    const newMeasurement = {
      groupId,
      sampleName: "Режимы измерения",
      sampleNumber: modesSampleNumber,
      measurementDate: "2026-09-21",
    };
    const modes = {
      mode1: "1;1.5;6",
      mode2: "1,5",
      mode3: "1, 12",
      mode4: "150820",
      mode5: "AL Li3; SiL2,3",
      mode6: "Step 2",
    };
    const created = await agent.post("/api/measurements").send({ ...newMeasurement, ...modes });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject(modes);
    const id = created.body.data.id;

    const other = await agent.post("/api/measurements").send({
      ...newMeasurement,
      measurementDate: "2026-09-20",
      mode4: "250821",
      mode5: "Zn",
      mode6: "Step 9",
    });
    expect(other.status).toBe(201);

    const filters = [["mode4", "50820"], ["mode5", "sil2,3"], ["mode6", "step 2"]] as const;
    for (const [field, search] of filters) {
      const filtered = await agent.get("/api/measurements").query({
        sampleNumber: modesSampleNumber, [field]: search,
      });
      expect(filtered.status).toBe(200);
      expect(filtered.body.data).toMatchObject([{ id, ...modes }]);

      const sorted = await agent.get("/api/measurements").query({
        sampleNumber: modesSampleNumber, sortBy: field, sortDirection: "desc",
      });
      expect(sorted.status).toBe(200);
      expect(sorted.body.data).toMatchObject([{ id: other.body.data.id }, { id }]);
    }

    const updated = await agent.patch(`/api/measurements/${id}`).send({
      mode4: "", mode5: "Ti L3; SiL2,3", mode6: null,
    });
    expect(updated.status).toBe(200);
    const detail = await agent.get(`/api/measurements/${id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({ ...modes, mode4: null, mode5: "Ti L3; SiL2,3", mode6: null });
  });

  it("updates only the fields sent in PATCH", async () => {
    const response = await agent
      .patch(`/api/measurements/${measurementId}`)
      .send({ isReference: true });

    expect(response.status).toBe(200);
    expect(response.body.data.isReference).toBe(true);
    expect(response.body.data.isRepair).toBe(false);
  });

  it("returns a clear error when the record has no file", async () => {
    const response = await agent.get(`/api/measurements/${measurementId}/file`);
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("FILE_NOT_FOUND");
  });

  it("enforces group owner, operator and viewer permissions", async () => {
    const groupResponse = await agent.post("/api/groups").send({
      name: permissionsGroupName,
      description: "Temporary permissions test",
      status: "ACTIVE",
    });
    expect(groupResponse.status).toBe(201);
    const permissionsGroupId = groupResponse.body.data.id as string;

    const createUser = async (
      kind: "operator" | "viewer" | "owner",
      role: "OPERATOR" | "USER",
      isOwner: boolean,
      status: "ACTIVE" | "BLOCKED" = "ACTIVE",
    ) => {
      const userLogin = `permissions-${suffix}-${kind}`;
      const response = await agent.post("/api/users").send({
        fullName: userLogin,
        login: userLogin,
        password,
        role,
        status,
        memberships: [{ groupId: permissionsGroupId, isOwner }],
      });
      expect(response.status).toBe(201);
      return userLogin;
    };

    const operatorLogin = await createUser("operator", "OPERATOR", false);
    const viewerLogin = await createUser("viewer", "USER", false);
    const ownerLogin = await createUser("owner", "USER", true);

    const operatorAgent = request.agent(app);
    const viewerAgent = request.agent(app);
    const ownerAgent = request.agent(app);
    expect((await operatorAgent.post("/api/auth/login").send({ login: operatorLogin, password })).status).toBe(200);
    expect((await viewerAgent.post("/api/auth/login").send({ login: viewerLogin, password })).status).toBe(200);
    expect((await ownerAgent.post("/api/auth/login").send({ login: ownerLogin, password })).status).toBe(200);

    const created = await operatorAgent.post("/api/measurements").send({
      groupId: permissionsGroupId,
      sampleName: "Permissions sample",
      sampleNumber: permissionsSampleNumber,
      measurementDate: "2026-09-21",
      isReference: false,
      isRepair: false,
    });
    expect(created.status).toBe(201);
    expect(created.body.data.permissions).toEqual({
      canEdit: true,
      canDelete: false,
      canManageFile: true,
    });
    const permissionsMeasurementId = created.body.data.id as string;

    const visible = await viewerAgent
      .get("/api/measurements")
      .query({ sampleNumber: permissionsSampleNumber });
    expect(visible.status).toBe(200);
    expect(visible.body.pagination.total).toBe(1);
    expect(visible.body.data[0].permissions.canEdit).toBe(false);
    expect(
      (await viewerAgent.patch(`/api/measurements/${permissionsMeasurementId}`).send({ mode1: "forbidden" })).status,
    ).toBe(403);

    expect(
      (await operatorAgent.patch(`/api/measurements/${permissionsMeasurementId}`).send({ mode1: "operator" })).status,
    ).toBe(200);
    expect((await operatorAgent.delete(`/api/measurements/${permissionsMeasurementId}`)).status).toBe(403);

    const ownerUpdate = await ownerAgent
      .patch(`/api/measurements/${permissionsMeasurementId}`)
      .send({ mode2: "owner" });
    expect(ownerUpdate.status).toBe(200);
    expect(ownerUpdate.body.data.permissions.canDelete).toBe(true);
    expect((await ownerAgent.delete(`/api/measurements/${permissionsMeasurementId}`)).status).toBe(204);

    const secondAdmin = await agent.post("/api/users").send({
      fullName: "Second admin",
      login: `permissions-${suffix}-second-admin`,
      password,
      role: "ADMIN",
      status: "ACTIVE",
      memberships: [{ groupId: permissionsGroupId, isOwner: false }],
    });
    expect(secondAdmin.status).toBe(400);
  });

  it("releases a deleted operator's login and preserves their measurement history", async () => {
    const group = await agent.post("/api/groups").send({ name: deletionGroupName });
    expect(group.status).toBe(201);
    const originalGroupId = group.body.data.id as string;
    const operatorLogin = `permissions-${suffix}-delete-target`;
    const operatorName = "Оператор для проверки удаления";
    const operator = await agent.post("/api/users").send({
      fullName: operatorName,
      login: operatorLogin,
      password,
      role: "OPERATOR",
      memberships: [{ groupId: originalGroupId }],
    });
    expect(operator.status).toBe(201);
    const operatorId = operator.body.data.id as string;

    const operatorAgent = request.agent(app);
    expect((await operatorAgent.post("/api/auth/login").send({ login: operatorLogin, password })).status).toBe(200);
    const record = await operatorAgent.post("/api/measurements").send({
      groupId: originalGroupId,
      sampleName: "Измерение удаляемого оператора",
      sampleNumber: permissionsSampleNumber,
      measurementDate: "2026-09-21",
    });
    expect(record.status).toBe(201);
    const recordId = record.body.data.id as string;
    await pool.query(
      `INSERT INTO files (measurement_id, original_name, object_key, size, mime_type)
       VALUES ($1, 'sample.txt', $2, 1, 'text/plain')`,
      [recordId, `integration-fixtures/${suffix}/sample.txt`],
    );

    expect((await operatorAgent.delete(`/api/users/${operatorId}`)).status).toBe(403);
    const admin = await agent.get("/api/auth/me");
    const protectedDelete = await agent.delete(`/api/users/${admin.body.data.id}`);
    expect(protectedDelete.status).toBe(403);
    expect(protectedDelete.body.error.code).toBe("ADMIN_PROTECTED");

    expect((await agent.delete(`/api/users/${operatorId}`)).status).toBe(204);
    expect((await agent.delete(`/api/users/${operatorId}`)).status).toBe(404);
    expect((await operatorAgent.get("/api/auth/me")).status).toBe(401);
    expect(await findUserByLogin(operatorLogin)).toBeNull();
    expect((await pool.query("SELECT 1 FROM sessions WHERE user_id = $1", [operatorId])).rowCount).toBe(0);
    expect((await agent.get(`/api/users/${operatorId}`)).status).toBe(404);
    expect((await agent.patch(`/api/users/${operatorId}`).send({ status: "ACTIVE" })).status).toBe(404);
    expect((await agent.get("/api/users").query({ query: operatorLogin })).body.data).toEqual([]);

    const remainingGroup = await agent.get(`/api/groups/${originalGroupId}`);
    expect(remainingGroup.body.data).toMatchObject({ memberCount: 0, members: [] });
    expect((await agent.post(`/api/groups/${originalGroupId}/members`).send({ userId: operatorId })).status).toBe(404);

    const replacementInput = {
      fullName: "Новый пользователь",
      login: operatorLogin,
      password: "Replacement_password_2026!",
      role: "USER",
      memberships: [{ groupId }],
    };
    const replacement = await agent.post("/api/users").send(replacementInput);
    expect(replacement.status).toBe(201);
    const replacementId = replacement.body.data.id as string;
    expect(replacementId).not.toBe(operatorId);
    expect((await agent.post("/api/users").send(replacementInput)).status).toBe(409);

    const replacementAgent = request.agent(app);
    const replacementSession = await replacementAgent.post("/api/auth/login").send({
      login: operatorLogin,
      password: replacementInput.password,
    });
    expect(replacementSession.status).toBe(200);
    expect(replacementSession.body.data.id).toBe(replacementId);
    expect((await operatorAgent.get("/api/auth/me")).status).toBe(401);

    const movedRecord = await agent.patch(`/api/measurements/${recordId}`).send({ groupId });
    expect(movedRecord.status).toBe(200);
    expect(movedRecord.body.data).toMatchObject({
      group: { id: groupId },
      creator: { id: operatorId, fullName: operatorName },
      operator: { id: operatorId, fullName: operatorName },
      file: { originalName: "sample.txt" },
    });
  });

  storageIt("validates and completes the file lifecycle in Object Storage", async () => {
    const tooLarge = await agent
      .post(`/api/measurements/${measurementId}/file`)
      .attach("file", Buffer.alloc(10 * 1_024 * 1_024 + 1), "measurement.zip");
    expect(tooLarge.status).toBe(400);
    expect(tooLarge.body.error.code).toBe("FILE_TOO_LARGE");

    const firstContent = "sample,value\nA,42\n";
    const upload = await agent
      .post(`/api/measurements/${measurementId}/file`)
      .attach("file", Buffer.from(firstContent), "results.csv");
    expect(upload.status).toBe(201);
    expect(upload.body.data.originalName).toBe("results.csv");

    const firstDownload = await agent.get(`/api/measurements/${measurementId}/file`);
    expect(firstDownload.status).toBe(200);
    expect(firstDownload.text).toBe(firstContent);

    const secondContent = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const replacement = await agent
      .post(`/api/measurements/${measurementId}/file`)
      .attach("file", secondContent, { filename: "report.pdf", contentType: "application/pdf" });
    expect(replacement.status).toBe(200);

    const secondDownload = await agent.get(`/api/measurements/${measurementId}/file`);
    expect(secondDownload.status).toBe(200);
    expect(secondDownload.headers["content-type"]).toContain("application/pdf");
    expect(secondDownload.body).toEqual(secondContent);

    expect((await agent.delete(`/api/measurements/${measurementId}/file`)).status).toBe(204);
    expect((await agent.get(`/api/measurements/${measurementId}/file`)).status).toBe(404);
  });

  it("deletes the measurement and logs out", async () => {
    expect((await agent.delete(`/api/measurements/${measurementId}`)).status).toBe(204);
    expect((await agent.get(`/api/measurements/${measurementId}`)).status).toBe(404);
    expect((await agent.post("/api/auth/logout")).status).toBe(204);
    expect((await agent.get("/api/auth/me")).status).toBe(401);
  });

  it("rate-limits repeated failed login attempts", async () => {
    for (let attempt = 0; attempt < config.LOGIN_RATE_LIMIT_MAX_ATTEMPTS; attempt += 1) {
      const response = await request(app)
        .post("/api/auth/login")
        .send({ login: `missing-${suffix}`, password: "wrong" });
      expect(response.status).toBe(401);
    }

    const blocked = await request(app)
      .post("/api/auth/login")
      .send({ login: `missing-${suffix}`, password: "wrong" });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("TOO_MANY_LOGIN_ATTEMPTS");
  });
});
