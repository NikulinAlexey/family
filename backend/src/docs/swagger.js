import swaggerUi from "swagger-ui-express";
import { Router } from "express";

const familyId = { name: "familyId", in: "path", required: true, schema: { type: "string", pattern: "^[a-f\\d]{24}$" } };
const taskId = { name: "taskId", in: "path", required: true, schema: { type: "string" } };
const recipeId = { name: "recipeId", in: "path", required: true, schema: { type: "string" } };
const requestBody = schema => ({ required: true, content: { "application/json": { schema } } });
const ref = name => ({ $ref: `#/components/schemas/${name}` });
const responses = success => ({ ...success, 401: { description: "Требуется действительный JWT" } });
const listQuery = [
  { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 50 } },
  { name: "skip", in: "query", schema: { type: "integer", minimum: 0, default: 0 } },
];

const openapiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Family Backend API",
    version: "1.0.0",
    description: "Семьи, совместные задачи и рецепты. Все семейные данные изолированы по членству пользователя.",
  },
  servers: [{ url: "/api/v1", description: "Текущий сервер" }],
  tags: [{ name: "Auth" }, { name: "Families" }, { name: "Tasks" }, { name: "Recipes" }],
  components: {
    securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
    schemas: {
      Error: {
        type: "object",
        properties: {
          error: {
            type: "object",
            properties: {
              code: { type: "string", example: "TASK_NOT_FOUND" },
              message: { type: "string" },
              details: { type: "array", items: { type: "object" } },
            },
          },
        },
      },
      Credentials: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email" },
          password: { type: "string", format: "password" },
        },
      },
      Register: {
        allOf: [
          ref("Credentials"),
          {
            type: "object",
            required: ["name"],
            properties: {
              name: { type: "string", maxLength: 80 },
              family_name: { type: "string", maxLength: 120 },
            },
          },
        ],
      },
      User: {
        type: "object",
        properties: {
          id: { type: "string" },
          email: { type: "string", format: "email" },
          name: { type: "string" },
          created_at: { type: "string", format: "date-time" },
        },
      },
      Family: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          owner_id: { type: "string" },
          invite_code: { type: "string" },
          members: { type: "array", items: { type: "object" } },
          created_at: { type: "string", format: "date-time" },
        },
      },
      TaskInput: {
        type: "object",
        properties: {
          text: { type: "string", maxLength: 500, description: "Одно задание; указывается вместо texts" },
          texts: { type: "array", maxItems: 20, items: { type: "string", maxLength: 500 } },
          repeat_days: { type: "integer", minimum: 1, maximum: 365, nullable: true },
          urgency: { type: "string", enum: ["not_urgent", "urgent"] },
        },
      },
      Task: {
        allOf: [
          ref("TaskInput"),
          {
            type: "object",
            properties: {
              id: { type: "string" },
              family_id: { type: "string" },
              created_at: { type: "string", format: "date-time" },
              next_due_at: { type: "string", format: "date-time", nullable: true },
              urgent_started_at: { type: "string", format: "date-time" },
              completed_dates: { type: "array", maxItems: 4, items: { type: "string", format: "date-time" } },
              chain_id: { type: "string", nullable: true },
              chain_order: { type: "integer" },
              chain_done: { type: "boolean" },
              chain_repeat_days: { type: "integer", nullable: true },
              chain_position: { type: "integer", nullable: true },
              chain_total: { type: "integer", nullable: true },
              is_due: { type: "boolean" },
              urgency_level: { type: "string", enum: ["", "urgent-orange", "urgent-red"] },
            },
          },
        ],
      },
      RecipeInput: {
        type: "object",
        required: ["title"],
        properties: {
          title: { type: "string", maxLength: 200 },
          description: { type: "string", maxLength: 2000 },
          ingredients: {
            type: "array",
            maxItems: 100,
            items: {
              type: "object",
              required: ["name"],
              properties: { name: { type: "string" }, amount: { type: "string" } },
            },
          },
          steps: {
            type: "array",
            maxItems: 100,
            items: {
              type: "object",
              required: ["order", "text"],
              properties: { order: { type: "integer", minimum: 0 }, text: { type: "string" } },
            },
          },
          cooking_minutes: { type: "integer", nullable: true },
          servings: { type: "integer", nullable: true },
          tags: { type: "array", maxItems: 20, items: { type: "string" } },
          is_favorite: { type: "boolean" },
        },
      },
      Recipe: {
        allOf: [
          ref("RecipeInput"),
          {
            type: "object",
            properties: {
              id: { type: "string" },
              family_id: { type: "string" },
              created_at: { type: "string", format: "date-time" },
              updated_at: { type: "string", format: "date-time" },
            },
          },
        ],
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Зарегистрировать пользователя и создать его семью",
        security: [],
        requestBody: requestBody(ref("Register")),
        responses: { 201: { description: "Создано; возвращает user, family, access_token" }, 409: { description: "Email занят" }, 422: { description: "Ошибка валидации" } },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Войти",
        security: [],
        requestBody: requestBody(ref("Credentials")),
        responses: { 200: { description: "Возвращает user, family, access_token" }, 401: { description: "Неверные данные" } },
      },
    },
    "/auth/me": {
      get: { tags: ["Auth"], summary: "Текущий пользователь", responses: responses({ 200: { description: "Пользователь" } }) },
    },
    "/auth/families/join": {
      post: {
        tags: ["Auth", "Families"],
        summary: "Присоединиться к семье по коду",
        requestBody: requestBody({ type: "object", required: ["invite_code"], properties: { invite_code: { type: "string", minLength: 4, maxLength: 16 } } }),
        responses: responses({ 201: { description: "Участник добавлен" }, 409: { description: "Уже участник" } }),
      },
    },
    "/families": {
      get: { tags: ["Families"], summary: "Семьи пользователя", responses: responses({ 200: { description: "Список items" } }) },
      post: {
        tags: ["Families"],
        summary: "Создать дополнительную семью",
        requestBody: requestBody({ type: "object", required: ["name"], properties: { name: { type: "string", maxLength: 120 } } }),
        responses: responses({ 201: { description: "Семья создана" } }),
      },
    },
    "/families/{familyId}": {
      parameters: [familyId],
      get: { tags: ["Families"], summary: "Карточка семьи", responses: responses({ 200: { description: "Семья" }, 403: { description: "Не участник" }, 404: { description: "Не найдена" } }) },
      patch: {
        tags: ["Families"],
        summary: "Переименовать семью (только владелец)",
        requestBody: requestBody({ type: "object", required: ["name"], properties: { name: { type: "string", maxLength: 120 } } }),
        responses: responses({ 200: { description: "Обновлено" }, 403: { description: "Недостаточно прав" } }),
      },
    },
    "/families/{familyId}/members": {
      parameters: [familyId],
      get: { tags: ["Families"], summary: "Участники семьи", responses: responses({ 200: { description: "Список items" } }) },
    },
    "/families/{familyId}/tasks": {
      parameters: [familyId],
      get: {
        tags: ["Tasks"],
        summary: "Доступные шаги задач и цепочек",
        parameters: [{ name: "only_due", in: "query", schema: { type: "boolean", default: false } }],
        responses: responses({ 200: { description: "Список items", content: { "application/json": { schema: { type: "object", properties: { items: { type: "array", items: ref("Task") } } } } } } }),
      },
      post: {
        tags: ["Tasks"],
        summary: "Создать задачу или цепочку",
        requestBody: requestBody(ref("TaskInput")),
        responses: responses({ 201: { description: "Созданные задачи" }, 422: { description: "Ошибка валидации" } }),
      },
    },
    "/families/{familyId}/tasks/{taskId}": {
      parameters: [familyId, taskId],
      get: { tags: ["Tasks"], summary: "Получить задачу", responses: responses({ 200: { description: "Задача" }, 404: { description: "Не найдена" } }) },
      patch: {
        tags: ["Tasks"],
        summary: "Обновить задачу",
        requestBody: requestBody(ref("TaskInput")),
        responses: responses({ 200: { description: "Обновлено" }, 404: { description: "Не найдена" } }),
      },
      delete: { tags: ["Tasks"], summary: "Удалить задачу или всю её цепочку", responses: responses({ 200: { description: "Удалено" }, 404: { description: "Не найдена" } }) },
    },
    "/families/{familyId}/tasks/{taskId}/complete": {
      parameters: [familyId, taskId],
      post: {
        tags: ["Tasks"],
        summary: "Атомарно выполнить задачу и записать историю",
        responses: responses({ 200: { description: "Обновлённая task (или null) и history" }, 409: { description: "Шаг недоступен или уже выполнен" } }),
      },
    },
    "/families/{familyId}/tasks-history": {
      parameters: [familyId],
      get: { tags: ["Tasks"], summary: "История выполнения", parameters: listQuery, responses: responses({ 200: { description: "items, total, limit, skip" } }) },
      delete: { tags: ["Tasks"], summary: "Очистить историю семьи", responses: responses({ 200: { description: "Количество deleted" } }) },
    },
    "/families/{familyId}/recipes": {
      parameters: [familyId],
      get: {
        tags: ["Recipes"],
        summary: "Рецепты с поиском, фильтрами и пагинацией",
        parameters: [
          { name: "search", in: "query", schema: { type: "string", maxLength: 120 } },
          { name: "tag", in: "query", schema: { type: "string", maxLength: 40 } },
          { name: "only_favorite", in: "query", schema: { type: "boolean", default: false } },
          ...listQuery,
        ],
        responses: responses({ 200: { description: "items, total, limit, skip" } }),
      },
      post: {
        tags: ["Recipes"],
        summary: "Создать рецепт",
        requestBody: requestBody(ref("RecipeInput")),
        responses: responses({ 201: { description: "Рецепт создан" } }),
      },
    },
    "/families/{familyId}/recipes/{recipeId}": {
      parameters: [familyId, recipeId],
      get: { tags: ["Recipes"], summary: "Получить рецепт", responses: responses({ 200: { description: "Рецепт" }, 404: { description: "Не найден" } }) },
      patch: {
        tags: ["Recipes"],
        summary: "Обновить рецепт",
        requestBody: requestBody(ref("RecipeInput")),
        responses: responses({ 200: { description: "Обновлено" }, 404: { description: "Не найден" } }),
      },
      delete: { tags: ["Recipes"], summary: "Удалить рецепт", responses: responses({ 200: { description: "Удалено" }, 404: { description: "Не найден" } }) },
    },
  },
};

export const swaggerRouter = Router();
swaggerRouter.get("/", swaggerUi.serve, swaggerUi.setup(openapiSpec, { customSiteTitle: "Family API" }));
swaggerRouter.getSpec = () => openapiSpec;
