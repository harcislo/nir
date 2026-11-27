# API портала «ЛабЛог»

## Общая информация

- Production URL: `https://лаблог.рф`
- Формат обмена: JSON, кроме загрузки и скачивания файла.
- Авторизация: сессионная cookie `measurement_session`.
- Cookie создаётся при входе и имеет параметры `HttpOnly`, `Secure` в production, `SameSite=Lax`, `Path=/`.
- По умолчанию сессия действует 168 часов.

## Карта маршрутов

| Метод | URL | Назначение | Авторизация |
|---|---|---|---|
| `GET` | `/health` | Базовая проверка API | Нет |
| `GET` | `/health/live` | Проверка процесса API | Нет |
| `GET` | `/health/ready` | Проверка PostgreSQL и Object Storage | Нет |
| `GET` | `/api/openapi.json` | OpenAPI 3.1 в JSON | Нет |
| `GET` | `/api/docs/` | Swagger UI | Нет |
| `POST` | `/api/auth/login` | Вход и создание сессии | Нет |
| `POST` | `/api/auth/logout` | Завершение сессии | Нет |
| `GET` | `/api/auth/me` | Текущий пользователь | Cookie |
| `GET` | `/api/measurements` | Список, фильтры и пагинация | Cookie |
| `POST` | `/api/measurements` | Создание измерения | Cookie |
| `GET` | `/api/measurements/{id}` | Одно измерение | Cookie |
| `PATCH` | `/api/measurements/{id}` | Изменение записи | Cookie |
| `DELETE` | `/api/measurements/{id}` | Удаление записи и файла | Cookie |
| `POST` | `/api/measurements/{id}/file` | Добавление или замена файла | Cookie |
| `GET` | `/api/measurements/{id}/file` | Скачивание файла | Cookie |
| `DELETE` | `/api/measurements/{id}/file` | Удаление файла | Cookie |

## Health

### `GET /health`

Ответ `200 OK`:

```json
{
  "status": "ok"
}
```

### `GET /health/live`

Подтверждает, что Node.js-процесс работает. Ответ `200 OK`:

```json
{
  "status": "ok"
}
```

### `GET /health/ready`

Проверяет подключение к PostgreSQL и Yandex Object Storage.

Ответ `200 OK` или `503 Service Unavailable`:

```json
{
  "status": "ready",
  "checks": {
    "database": "ok",
    "objectStorage": "ok"
  }
}
```

## Авторизация

### `POST /api/auth/login`

`Content-Type: application/json`

```json
{
  "login": "admin",
  "password": "admin"
}
```

Ограничения:

- `login`: от 1 до 100 символов;
- `password`: от 1 до 200 символов;
- по умолчанию не более 10 неудачных попыток за 15 минут.

Ответ `200 OK`, а также заголовок `Set-Cookie`:

```json
{
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "login": "admin"
  }
}
```

Ошибки: `400`, `401 INVALID_CREDENTIALS`, `429 TOO_MANY_LOGIN_ATTEMPTS`.

### `POST /api/auth/logout`

Удаляет сессию и cookie. Тело запроса не нужно.

Ответ: `204 No Content`.

### `GET /api/auth/me`

Ответ `200 OK`:

```json
{
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "login": "admin"
  }
}
```

Без действующей cookie: `401 UNAUTHORIZED`.

## Измерения

### Модель MeasurementInput

```json
{
  "sampleName": "Образец А",
  "sampleNumber": "A-125",
  "organization": "ООО Тест",
  "customer": "НИИ",
  "mode1": "R1",
  "mode2": "R2",
  "mode3": "R3",
  "measurementDate": "2026-09-26",
  "measurementTime": "13:20",
  "isReference": false,
  "isRepair": false
}
```

Обязательные поля при создании: `sampleName`, `sampleNumber`, `measurementDate`. Для `isReference` и `isRepair` по умолчанию используется `false`.

| Поле | Тип | Ограничение |
|---|---|---|
| `sampleName` | string | 1–255 |
| `sampleNumber` | string | 1–100 |
| `organization` | string/null | до 255 |
| `customer` | string/null | до 255 |
| `mode1`, `mode2`, `mode3` | string/null | до 255 |
| `measurementDate` | string | `YYYY-MM-DD` |
| `measurementTime` | string/null | `HH:MM` или `HH:MM:SS` |
| `isReference` | boolean | `true`/`false` |
| `isRepair` | boolean | `true`/`false` |

Пустые строки в необязательных текстовых полях преобразуются в `null`.

### Модель Measurement

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "sampleName": "Образец А",
  "sampleNumber": "A-125",
  "organization": "ООО Тест",
  "customer": "НИИ",
  "mode1": "R1",
  "mode2": null,
  "mode3": null,
  "measurementDate": "2026-09-26",
  "measurementTime": "13:20:00",
  "isReference": false,
  "isRepair": false,
  "file": {
    "id": "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
    "originalName": "result.pdf",
    "size": 524288
  },
  "createdAt": "2026-09-26T10:20:30.000Z",
  "updatedAt": "2026-09-26T10:20:30.000Z"
}
```

`file` равен `null`, если файл не прикреплён.

### `GET /api/measurements`

Параметры query string:

| Параметр | Тип | По умолчанию / назначение |
|---|---|---|
| `page` | integer > 0 | `1` |
| `pageSize` | `20`, `50`, `100` | `20` |
| `dateFrom` | `YYYY-MM-DD` | дата от |
| `dateTo` | `YYYY-MM-DD` | дата до |
| `sampleName` | string | название образца |
| `sampleNumber` | string | номер образца |
| `organization` | string | организация |
| `customer` | string | заказчик |
| `mode1`, `mode2`, `mode3` | string | режимы |
| `isReference` | `true`/`false` | эталон |
| `isRepair` | `true`/`false` | ремонт |
| `hasFile` | `true`/`false` | наличие файла |

`dateFrom` не может быть позже `dateTo`.

Пример:

```http
GET /api/measurements?page=1&pageSize=20&dateFrom=2026-09-01&hasFile=true
```

Ответ `200 OK`:

```json
{
  "data": [],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "total": 0,
    "totalPages": 0
  }
}
```

### `POST /api/measurements`

`Content-Type: application/json`. Тело — `MeasurementInput`.

Ответ: `201 Created` с объектом `{ "data": Measurement }`.

Ошибки: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

### `GET /api/measurements/{id}`

`id` — UUID измерения.

Ответ: `200 OK` с объектом `{ "data": Measurement }`.

Ошиби: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 MEASUREMENT_NOT_FOUND`.

### `PATCH /api/measurements/{id}`

`Content-Type: application/json`. Можно передать любые поля `MeasurementInput`, но нужно передать хотя бы одно поле.

```json
{
  "isRepair": true,
  "mode2": "новый режим"
}
```

Ответ: `200 OK` с объектом `{ "data": Measurement }`.

Ошибки: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 MEASUREMENT_NOT_FOUND`.

### `DELETE /api/measurements/{id}`

Удаляет измерение, метаданные файла и объект из Object Storage.

Ответ: `204 No Content`.

Ошибки: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 MEASUREMENT_NOT_FOUND`.

## Файлы

### `POST /api/measurements/{id}/file`

- `Content-Type: multipart/form-data`;
- имя поля: `file`;
- не более одного файла;
- максимальный размер: 10 МБ;
- тип файла не ограничен.

Если файл у измерения уже есть, он заменяется.

Ответ `201 Created` при добавлении или `200 OK` при замене:

```json
{
  "data": {
    "id": "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
    "originalName": "result.pdf",
    "size": 524288,
    "createdAt": "2026-09-26T10:20:30.000Z"
  }
}
```

Ошибки: `400 FILE_REQUIRED`, `400 FILE_TOO_LARGE`, `400 FILE_UPLOAD_ERROR`, `401 UNAUTHORIZED`, `404 MEASUREMENT_NOT_FOUND`.

### `GET /api/measurements/{id}/file`

Возвращает бинарный файл. Ответ содержит `Content-Disposition` с исходным именем, `Content-Type` и `Content-Length`.

Ответ: `200 OK`.

Ошибки: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 FILE_NOT_FOUND`.

### `DELETE /api/measurements/{id}/file`

Удаляет метаданные из PostgreSQL и файл из Object Storage.

Ответ: `204 No Content`.

Ошиби: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 FILE_NOT_FOUND`.

## Формат ошибки

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Переданы некорректные данны",
    "details": {}
  }
}
```

Основные коды:

| HTTP | `error.code` | Значение |
|---|---|---|
| `400` | `INVALID_JSON` | Некорректный JSON |
| `400` | `VALIDATION_ERROR` | Ошибка валидации |
| `400` | `VALUE_TOO_LONG` | Значение слишком длинное |
| `400` | `FILE_REQUIRED` | Файл не передан |
| `400` | `FILE_TOO_LARGE` | Файл больше 10 МБ |
| `400` | `FILE_UPLOAD_ERROR` | Ошибка multipart-загрузки |
| `401` | `INVALID_CREDENTIALS` | Неверный логин или пароль |
| `401` | `UNAUTHORIZED` | Нет сессии или она истекла |
| `404` | `MEASUREMENT_NOT_FOUND` | Измерение не найдено |
| `404` | `FILE_NOT_FOUND` | Файл не найден |
| `404` | `NOT_FOUND` | Маршрут не найден |
| `409` | `DATABASE_CONFLICT` | Конфликт данных |
| `429` | `TOO_MANY_LOGIN_ATTEMPTS` | Слишком много попыток входа |
| `500` | `INTERNAL_ERROR` | Необработанная ошибка |
| `503` | `DATABASE_UNAVAILABLE` | PostgreSQL недоступен |

## Пример curl-сессии

```bash
curl -c cookies.txt \
  -H 'Content-Type: application/json' \
  -d '{"login":"admin","password":"admin"}' \
  'https://лаблог.рф/api/auth/login'

curl -b cookies.txt \
  'https://лаблог.рф/api/measurements?page=1&pageSize=20'
```

