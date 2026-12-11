import { config } from "./config.js";
import { measurementSortFields } from "./modules/measurements/measurement.schemas.js";

export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "Measurement Portal API",
    version: "0.1.0",
    description: "API MVP портала результатов измерений",
  },
  servers: [{ url: "/", description: "Current server" }],
  tags: [
    { name: "Health", description: "Состояние сервиса" },
    { name: "Auth", description: "Пользовательская сессия" },
    { name: "Measurements", description: "Результаты измерений" },
    { name: "Files", description: "Файлы измерений" },
    { name: "Users", description: "Пользователи (только администратор)" },
    { name: "Groups", description: "Группы и членство" },
  ],
  components: {
    securitySchemes: {
      sessionCookie: {
        type: "apiKey",
        in: "cookie",
        name: config.SESSION_COOKIE_NAME,
      },
    },
    schemas: {
      Error: {
        type: "object",
        required: ["error"],
        properties: {
          error: {
            type: "object",
            required: ["code", "message"],
            properties: {
              code: { type: "string", example: "VALIDATION_ERROR" },
              message: { type: "string", example: "Переданы некорректные данные" },
              details: {},
            },
          },
        },
      },
      User: {
        type: "object",
        required: ["id", "login", "fullName", "role", "status"],
        properties: {
          id: { type: "string", format: "uuid" },
          login: { type: "string", example: "admin" },
          fullName: { type: "string", example: "Администратор" },
          role: { type: "string", enum: ["ADMIN", "OPERATOR", "USER"] },
          status: { type: "string", enum: ["ACTIVE", "BLOCKED"] },
        },
      },
      MembershipInput: {
        type: "object",
        required: ["groupId", "isOwner"],
        properties: {
          groupId: { type: "string", format: "uuid" },
          isOwner: { type: "boolean" },
        },
      },
      ManagedUserInput: {
        type: "object",
        required: ["fullName", "login", "role", "status", "memberships"],
        properties: {
          fullName: { type: "string", maxLength: 255 },
          organization: { type: ["string", "null"] },
          position: { type: ["string", "null"] },
          phone: { type: ["string", "null"] },
          email: { type: ["string", "null"], format: "email" },
          login: { type: "string" },
          password: { type: "string", minLength: 8, format: "password" },
          role: { type: "string", enum: ["OPERATOR", "USER"] },
          status: { type: "string", enum: ["ACTIVE", "BLOCKED"] },
          memberships: { type: "array", items: { $ref: "#/components/schemas/MembershipInput" } },
        },
      },
      GroupInput: {
        type: "object",
        required: ["name"],
        properties: {
          name: { type: "string", maxLength: 255 },
          description: { type: ["string", "null"] },
          status: { type: "string", enum: ["ACTIVE", "ARCHIVED"] },
        },
      },
      FileMetadata: {
        type: "object",
        required: ["id", "originalName", "size"],
        properties: {
          id: { type: "string", format: "uuid" },
          originalName: { type: "string", example: "measurement.pdf" },
          size: { type: "integer", maximum: 10485760, example: 524288 },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      MeasurementInput: {
        type: "object",
        required: ["groupId", "sampleName", "sampleNumber", "measurementDate"],
        properties: {
          groupId: { type: "string", format: "uuid" },
          operatorId: { type: ["string", "null"], format: "uuid" },
          sampleName: { type: "string", maxLength: 255, example: "Образец А" },
          sampleNumber: { type: "string", maxLength: 100, example: "A-125" },
          organization: { type: ["string", "null"], maxLength: 255, example: "ООО Тест" },
          customer: { type: ["string", "null"], maxLength: 255, example: "НИИ" },
          mode1: { type: ["string", "null"], maxLength: 255, description: "Режим 1 U, kV", example: "1;1.5;6" },
          mode2: { type: ["string", "null"], maxLength: 255, description: "Режим 2 I, mA", example: "1.5" },
          mode3: { type: ["string", "null"], maxLength: 255, description: "Режим 3 t, c", example: "12" },
          mode4: { type: ["string", "null"], maxLength: 255, description: "Режим 4 Н.Т", example: "150820" },
          mode5: { type: ["string", "null"], maxLength: 255, description: "Режим 5 Тип спектра", example: "AL Li3; SiL2,3" },
          mode6: { type: ["string", "null"], maxLength: 255, description: "Режим 6 Step", example: "0.5" },
          measurementDate: { type: "string", format: "date", example: "2026-09-21" },
          measurementTime: { type: ["string", "null"], format: "time", example: "13:20" },
          isReference: { type: "boolean", default: false },
          isRepair: { type: "boolean", default: false },
        },
      },
      MeasurementPatch: {
        type: "object",
        minProperties: 1,
        properties: {
          sampleName: { $ref: "#/components/schemas/MeasurementInput/properties/sampleName" },
          groupId: { $ref: "#/components/schemas/MeasurementInput/properties/groupId" },
          operatorId: { $ref: "#/components/schemas/MeasurementInput/properties/operatorId" },
          sampleNumber: { $ref: "#/components/schemas/MeasurementInput/properties/sampleNumber" },
          organization: { $ref: "#/components/schemas/MeasurementInput/properties/organization" },
          customer: { $ref: "#/components/schemas/MeasurementInput/properties/customer" },
          mode1: { $ref: "#/components/schemas/MeasurementInput/properties/mode1" },
          mode2: { $ref: "#/components/schemas/MeasurementInput/properties/mode2" },
          mode3: { $ref: "#/components/schemas/MeasurementInput/properties/mode3" },
          mode4: { $ref: "#/components/schemas/MeasurementInput/properties/mode4" },
          mode5: { $ref: "#/components/schemas/MeasurementInput/properties/mode5" },
          mode6: { $ref: "#/components/schemas/MeasurementInput/properties/mode6" },
          measurementDate: { $ref: "#/components/schemas/MeasurementInput/properties/measurementDate" },
          measurementTime: { $ref: "#/components/schemas/MeasurementInput/properties/measurementTime" },
          isReference: { $ref: "#/components/schemas/MeasurementInput/properties/isReference" },
          isRepair: { $ref: "#/components/schemas/MeasurementInput/properties/isRepair" },
        },
      },
      Measurement: {
        allOf: [
          { $ref: "#/components/schemas/MeasurementInput" },
          {
            type: "object",
            required: ["id", "file", "createdAt", "updatedAt"],
            properties: {
              id: { type: "string", format: "uuid" },
              file: {
                oneOf: [{ $ref: "#/components/schemas/FileMetadata" }, { type: "null" }],
              },
              createdAt: { type: "string", format: "date-time" },
              updatedAt: { type: "string", format: "date-time" },
            },
          },
        ],
      },
    },
    responses: {
      Unauthorized: {
        description: "Требуется авторизация",
        content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
      },
      NotFound: {
        description: "Ресурс не найден",
        content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
      },
      ValidationError: {
        description: "Ошибка валидации",
        content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
      },
    },
  },
  paths: {
    "/health/live": {
      get: {
        tags: ["Health"],
        summary: "Проверить, что процесс работает",
        responses: { "200": { description: "Процесс работает" } },
      },
    },
    "/health/ready": {
      get: {
        tags: ["Health"],
        summary: "Проверить PostgreSQL и Object Storage",
        responses: {
          "200": { description: "Сервис готов" },
          "503": { description: "Одна из зависимостей недоступна" },
        },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Войти",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["login", "password"],
                properties: {
                  login: { type: "string", example: "admin" },
                  password: { type: "string", format: "password", example: "admin" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Вход выполнен, HttpOnly cookie установлена",
            content: { "application/json": { schema: { $ref: "#/components/schemas/User" } } },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "429": { description: "Слишком много попыток входа" },
        },
      },
    },
    "/api/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Выйти",
        responses: { "204": { description: "Сессия завершена" } },
      },
    },
    "/api/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Получить текущего пользователя",
        security: [{ sessionCookie: [] }],
        responses: {
          "200": {
            description: "Текущий пользователь",
            content: { "application/json": { schema: { $ref: "#/components/schemas/User" } } },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
        },
      },
    },
    "/api/measurements": {
      get: {
        tags: ["Measurements"],
        summary: "Получить таблицу измерений",
        security: [{ sessionCookie: [] }],
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "pageSize", in: "query", schema: { type: "integer", enum: [20, 50, 100], default: 20 } },
          { name: "sortBy", in: "query", schema: { type: "string", enum: measurementSortFields, default: "measurementDate" } },
          { name: "sortDirection", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
          { name: "dateFrom", in: "query", schema: { type: "string", format: "date" } },
          { name: "dateTo", in: "query", schema: { type: "string", format: "date" } },
          { name: "sampleName", in: "query", schema: { type: "string" } },
          { name: "sampleNumber", in: "query", schema: { type: "string" } },
          { name: "organization", in: "query", schema: { type: "string" } },
          { name: "customer", in: "query", schema: { type: "string" } },
          { name: "mode1", in: "query", schema: { type: "string" } },
          { name: "mode2", in: "query", schema: { type: "string" } },
          { name: "mode3", in: "query", schema: { type: "string" } },
          { name: "mode4", in: "query", schema: { type: "string" } },
          { name: "mode5", in: "query", schema: { type: "string" } },
          { name: "mode6", in: "query", schema: { type: "string" } },
          { name: "isReference", in: "query", schema: { type: "boolean" } },
          { name: "isRepair", in: "query", schema: { type: "boolean" } },
          { name: "hasFile", in: "query", schema: { type: "boolean" } },
          { name: "groupId", in: "query", schema: { type: "string", format: "uuid" } },
          { name: "creatorId", in: "query", schema: { type: "string", format: "uuid" } },
          { name: "operatorId", in: "query", schema: { type: "string", format: "uuid" } },
        ],
        responses: {
          "200": { description: "Страница измерений" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthorized" },
        },
      },
      post: {
        tags: ["Measurements"],
        summary: "Создать измерение без файла",
        security: [{ sessionCookie: [] }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/MeasurementInput" } } },
        },
        responses: {
          "201": { description: "Измерение создано" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthorized" },
        },
      },
    },
    "/api/measurements/{id}": {
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
      ],
      get: {
        tags: ["Measurements"],
        summary: "Получить измерение",
        security: [{ sessionCookie: [] }],
        responses: {
          "200": { description: "Измерение" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
      patch: {
        tags: ["Measurements"],
        summary: "Изменить измерение",
        security: [{ sessionCookie: [] }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/MeasurementPatch" } } },
        },
        responses: {
          "200": { description: "Измерение обновлено" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
      delete: {
        tags: ["Measurements"],
        summary: "Удалить измерение и связанный файл",
        security: [{ sessionCookie: [] }],
        responses: {
          "204": { description: "Измерение удалено" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/measurements/{id}/file": {
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
      ],
      post: {
        tags: ["Files"],
        summary: "Добавить или заменить файл",
        security: [{ sessionCookie: [] }],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["file"],
                properties: { file: { type: "string", format: "binary" } },
              },
            },
          },
        },
        responses: {
          "200": { description: "Файл заменён" },
          "201": { description: "Файл добавлен" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
      get: {
        tags: ["Files"],
        summary: "Скачать файл",
        security: [{ sessionCookie: [] }],
        responses: {
          "200": { description: "Файл", content: { "application/octet-stream": { schema: { type: "string", format: "binary" } } } },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
      delete: {
        tags: ["Files"],
        summary: "Удалить файл",
        security: [{ sessionCookie: [] }],
        responses: {
          "204": { description: "Файл удалён" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/users": {
      get: {
        tags: ["Users"], summary: "Получить пользователей", security: [{ sessionCookie: [] }],
        responses: { "200": { description: "Список пользователей" }, "403": { description: "Только для администратора" } },
      },
      post: {
        tags: ["Users"], summary: "Создать пользователя", security: [{ sessionCookie: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/ManagedUserInput",
                required: ["password"],
                properties: { memberships: { minItems: 1 } },
              },
            },
          },
        },
        responses: {
          "201": { description: "Пользователь создан" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "403": { description: "Только для администратора" },
        },
      },
    },
    "/api/users/{id}": {
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
      get: { tags: ["Users"], summary: "Получить пользователя", security: [{ sessionCookie: [] }], responses: { "200": { description: "Пользователь" }, "404": { $ref: "#/components/responses/NotFound" } } },
      patch: {
        tags: ["Users"], summary: "Изменить пользователя", security: [{ sessionCookie: [] }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ManagedUserInput" } } } },
        responses: { "200": { description: "Пользователь обновлён" }, "403": { description: "Администратора изменять нельзя" } },
      },
      delete: {
        tags: ["Users"], summary: "Удалить учётную запись пользователя", security: [{ sessionCookie: [] }],
        description: "Завершает сеансы, исключает пользователя из групп и освобождает логин. История измерений сохраняется.",
        responses: {
          "204": { description: "Пользователь удалён" },
          "400": { $ref: "#/components/responses/ValidationError" },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { description: "Только администратор может удалить учётную запись обычного пользователя или оператора" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/groups": {
      get: { tags: ["Groups"], summary: "Получить доступные группы", security: [{ sessionCookie: [] }], responses: { "200": { description: "Список групп" } } },
      post: {
        tags: ["Groups"], summary: "Создать группу", security: [{ sessionCookie: [] }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/GroupInput" } } } },
        responses: { "201": { description: "Группа создана" }, "403": { description: "Только для администратора" } },
      },
    },
    "/api/groups/{id}": {
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
      get: { tags: ["Groups"], summary: "Получить группу с участниками", security: [{ sessionCookie: [] }], responses: { "200": { description: "Группа" } } },
      patch: {
        tags: ["Groups"], summary: "Изменить группу", security: [{ sessionCookie: [] }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/GroupInput" } } } },
        responses: { "200": { description: "Группа обновлена" } },
      },
    },
    "/api/groups/{id}/members": {
      post: { tags: ["Groups"], summary: "Добавить участника", security: [{ sessionCookie: [] }], responses: { "201": { description: "Участник добавлен" } } },
    },
    "/api/groups/{id}/members/{userId}": {
      patch: { tags: ["Groups"], summary: "Назначить или снять владельца", security: [{ sessionCookie: [] }], responses: { "200": { description: "Членство обновлено" } } },
      delete: { tags: ["Groups"], summary: "Убрать участника", security: [{ sessionCookie: [] }], responses: { "204": { description: "Участник удалён из группы" } } },
    },
  },
} as const;
