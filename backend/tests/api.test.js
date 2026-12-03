import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27018/family_api_test";
process.env.MONGODB_REQUIRE_TRANSACTIONS = process.env.TEST_MONGODB_REQUIRE_TRANSACTIONS || "false";
process.env.JWT_SECRET = "integration-test-secret-with-at-least-32-characters";
process.env.BCRYPT_SALT_ROUNDS = "10";
process.env.LOG_PRETTY = "false";
process.env.LOG_LEVEL = "fatal";
process.env.SWAGGER_ENABLED = "false";

let app;
let mongoose;
let disconnectDatabase;

before(async () => {
  const database = await import("../src/config/db.js");
  mongoose = database.mongoose;
  disconnectDatabase = database.disconnectDatabase;
  await database.connectDatabase();
  await mongoose.connection.dropDatabase();
  const { createApp } = await import("../src/app.js");
  app = createApp();
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDatabase();
});

async function register(email, name = "Пользователь") {
  const response = await request(app)
    .post("/api/v1/auth/register")
    .send({ email, name, password: "password123", family_name: `Семья ${name}` });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body;
}

function authorized(token) {
  return { Authorization: `Bearer ${token}` };
}

test("health и readiness отражают подключение к базе", async () => {
  const live = await request(app).get("/health");
  assert.equal(live.status, 200);
  assert.equal(live.body.status, "ok");

  const ready = await request(app).get("/health/ready");
  assert.equal(ready.status, 200);
  assert.equal(ready.body.database, "connected");
});

test("регистрация, вход и JWT защищают API", async () => {
  const invalid = await request(app).post("/api/v1/auth/register").send({
    email: "bad-email",
    name: "Тест",
    password: "short",
  });
  assert.equal(invalid.status, 422);

  const account = await register("owner@example.com", "Владелец");
  assert.ok(account.access_token);
  assert.equal(account.family.members.length, 1);
  assert.equal(account.user.passwordHash, undefined);

  const duplicate = await request(app).post("/api/v1/auth/register").send({
    email: "owner@example.com",
    name: "Дубликат",
    password: "password123",
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.error.code, "EMAIL_TAKEN");

  const wrongPassword = await request(app)
    .post("/api/v1/auth/login")
    .send({ email: "owner@example.com", password: "incorrect" });
  assert.equal(wrongPassword.status, 401);

  const login = await request(app)
    .post("/api/v1/auth/login")
    .send({ email: "OWNER@example.com", password: "password123" });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.email, "owner@example.com");

  const me = await request(app).get("/api/v1/auth/me").set(authorized(login.body.access_token));
  assert.equal(me.status, 200);
  assert.equal(me.body.user.name, "Владелец");

  const anonymous = await request(app).get("/api/v1/families");
  assert.equal(anonymous.status, 401);
});

test("членство в семье и роли проверяются на сервере", async () => {
  const families = await request(app)
    .get("/api/v1/families")
    .set(authorized((await loginOwner()).access_token));
  const family = families.body.items[0];
  const outsider = await register("member@example.com", "Участник");

  const forbidden = await request(app)
    .get(`/api/v1/families/${family.id}/tasks`)
    .set(authorized(outsider.access_token));
  assert.equal(forbidden.status, 403);
  assert.equal(forbidden.body.error.code, "NOT_A_FAMILY_MEMBER");

  const joined = await request(app)
    .post("/api/v1/auth/families/join")
    .set(authorized(outsider.access_token))
    .send({ invite_code: family.invite_code.toLowerCase() });
  assert.equal(joined.status, 201);

  const duplicateJoin = await request(app)
    .post("/api/v1/auth/families/join")
    .set(authorized(outsider.access_token))
    .send({ invite_code: family.invite_code });
  assert.equal(duplicateJoin.status, 409);

  const allowed = await request(app)
    .get(`/api/v1/families/${family.id}/tasks`)
    .set(authorized(outsider.access_token));
  assert.equal(allowed.status, 200);

  const memberRename = await request(app)
    .patch(`/api/v1/families/${family.id}`)
    .set(authorized(outsider.access_token))
    .send({ name: "Запрещённое название" });
  assert.equal(memberRename.status, 403);

  const owner = await loginOwner();
  const ownerRename = await request(app)
    .patch(`/api/v1/families/${family.id}`)
    .set(authorized(owner.access_token))
    .send({ name: "Наша семья" });
  assert.equal(ownerRename.status, 200);

  const members = await request(app)
    .get(`/api/v1/families/${family.id}/members`)
    .set(authorized(owner.access_token));
  assert.equal(members.status, 200);
  assert.equal(members.body.items.length, 2);
});

async function loginOwner() {
  const response = await request(app)
    .post("/api/v1/auth/login")
    .send({ email: "owner@example.com", password: "password123" });
  assert.equal(response.status, 200);
  return response.body;
}

async function ownerContext() {
  const owner = await loginOwner();
  const families = await request(app).get("/api/v1/families").set(authorized(owner.access_token));
  return { token: owner.access_token, familyId: families.body.items[0].id };
}

test("новые задачи возвращаются выше старых", async () => {
  const { token, familyId } = await ownerContext();
  const older = await request(app)
    .post(`/api/v1/families/${familyId}/tasks`)
    .set(authorized(token))
    .send({ text: "Старая задача" });
  assert.equal(older.status, 201);

  await new Promise(resolve => setTimeout(resolve, 10));

  const newer = await request(app)
    .post(`/api/v1/families/${familyId}/tasks`)
    .set(authorized(token))
    .send({ text: "Новая задача" });
  assert.equal(newer.status, 201);

  const list = await request(app)
    .get(`/api/v1/families/${familyId}/tasks`)
    .set(authorized(token));
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.items.slice(0, 2).map(item => item.text), ["Новая задача", "Старая задача"]);
});

test("обычная задача выполняется один раз и оставляет одну запись истории", async () => {
  const { token, familyId } = await ownerContext();
  const created = await request(app)
    .post(`/api/v1/families/${familyId}/tasks`)
    .set(authorized(token))
    .send({ text: "Обычная задача", urgency: "urgent" });
  assert.equal(created.status, 201);
  const task = created.body.items[0];

  const updated = await request(app)
    .patch(`/api/v1/families/${familyId}/tasks/${task.id}`)
    .set(authorized(token))
    .send({ text: "Обновлённая задача", urgency: "not_urgent" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.task.text, "Обновлённая задача");

  const [first, second] = await Promise.all([
    request(app).post(`/api/v1/families/${familyId}/tasks/${task.id}/complete`).set(authorized(token)),
    request(app).post(`/api/v1/families/${familyId}/tasks/${task.id}/complete`).set(authorized(token)),
  ]);
  const statuses = [first.status, second.status];
  assert.equal(statuses.filter(status => status === 200).length, 1);
  assert.equal(statuses.filter(status => [404, 409].includes(status)).length, 1);
  const successful = [first, second].find(response => response.status === 200);
  assert.equal(successful.body.task, null);

  const list = await request(app).get(`/api/v1/families/${familyId}/tasks`).set(authorized(token));
  assert.equal(list.body.items.some(item => item.id === task.id), false);

  const history = await request(app)
    .get(`/api/v1/families/${familyId}/tasks-history`)
    .set(authorized(token));
  assert.equal(history.body.total, 1);
  assert.equal(history.body.items[0].text, "Обновлённая задача");
});

test("периодические задачи и цепочки сохраняют свои правила", async () => {
  const { token, familyId } = await ownerContext();
  const periodic = await request(app)
    .post(`/api/v1/families/${familyId}/tasks`)
    .set(authorized(token))
    .send({ text: "Полить цветы", repeat_days: 7 });
  const periodicId = periodic.body.items[0].id;
  const completed = await request(app)
    .post(`/api/v1/families/${familyId}/tasks/${periodicId}/complete`)
    .set(authorized(token));
  assert.equal(completed.status, 200);
  assert.ok(completed.body.task.next_due_at);
  assert.equal(completed.body.task.completed_dates.length, 1);

  const due = await request(app)
    .get(`/api/v1/families/${familyId}/tasks?only_due=true`)
    .set(authorized(token));
  assert.equal(due.body.items.some(item => item.id === periodicId), false);

  const chain = await request(app)
    .post(`/api/v1/families/${familyId}/tasks`)
    .set(authorized(token))
    .send({ texts: ["Шаг 1", "Шаг 2", "Шаг 3"] });
  assert.equal(chain.status, 201);
  const steps = chain.body.items;

  const hiddenStep = await request(app)
    .post(`/api/v1/families/${familyId}/tasks/${steps[1].id}/complete`)
    .set(authorized(token));
  assert.equal(hiddenStep.status, 409);
  assert.equal(hiddenStep.body.error.code, "TASK_NOT_ACTIVE");

  for (const step of steps) {
    const response = await request(app)
      .post(`/api/v1/families/${familyId}/tasks/${step.id}/complete`)
      .set(authorized(token));
    assert.equal(response.status, 200, JSON.stringify(response.body));
  }

  const tasks = await request(app).get(`/api/v1/families/${familyId}/tasks`).set(authorized(token));
  assert.equal(tasks.body.items.some(item => item.chain_id === steps[0].chain_id), false);

  const history = await request(app)
    .get(`/api/v1/families/${familyId}/tasks-history`)
    .set(authorized(token));
  assert.equal(history.body.total, 5);

  const cleared = await request(app)
    .delete(`/api/v1/families/${familyId}/tasks-history`)
    .set(authorized(token));
  assert.equal(cleared.body.deleted, 5);
});

test("рецепты поддерживают CRUD, поиск, фильтры и пагинацию", async () => {
  const { token, familyId } = await ownerContext();
  const payload = {
    title: "Борщ [домашний]",
    description: "Семейный рецепт",
    ingredients: [{ name: "Свёкла", amount: "2 шт." }],
    steps: [{ order: 0, text: "Сварить бульон" }],
    cooking_minutes: 120,
    servings: 4,
    tags: ["суп"],
    is_favorite: true,
  };
  const created = await request(app)
    .post(`/api/v1/families/${familyId}/recipes`)
    .set(authorized(token))
    .send(payload);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const recipe = created.body.recipe;

  const found = await request(app)
    .get(`/api/v1/families/${familyId}/recipes?search=${encodeURIComponent("[домашний]")}&only_favorite=true&limit=1`)
    .set(authorized(token));
  assert.equal(found.status, 200);
  assert.equal(found.body.total, 1);
  assert.equal(found.body.items[0].id, recipe.id);

  const updated = await request(app)
    .patch(`/api/v1/families/${familyId}/recipes/${recipe.id}`)
    .set(authorized(token))
    .send({ servings: 6, is_favorite: false });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.recipe.servings, 6);

  const removed = await request(app)
    .delete(`/api/v1/families/${familyId}/recipes/${recipe.id}`)
    .set(authorized(token));
  assert.equal(removed.status, 200);
  assert.equal(removed.body.deleted, true);

  const missing = await request(app)
    .get(`/api/v1/families/${familyId}/recipes/${recipe.id}`)
    .set(authorized(token));
  assert.equal(missing.status, 404);
});

test("семейные даты ежегодно повторяются, сортируются и поддерживают CRUD", async () => {
  const { token, familyId } = await ownerContext();
  const now = new Date();
  const birthdayDate = new Date(Date.UTC(1990, now.getUTCMonth(), now.getUTCDate() + 10));
  const weddingDate = new Date(Date.UTC(2015, now.getUTCMonth(), now.getUTCDate() - 5));

  const birthday = await request(app)
    .post(`/api/v1/families/${familyId}/events`)
    .set(authorized(token))
    .send({ title: "День рождения мамы", event_date: birthdayDate, event_type: "birthday", notes: "Поздравить" });
  assert.equal(birthday.status, 201, JSON.stringify(birthday.body));
  assert.equal(birthday.body.event.days_until, 10);

  const wedding = await request(app)
    .post(`/api/v1/families/${familyId}/events`)
    .set(authorized(token))
    .send({ title: "Годовщина свадьбы", event_date: weddingDate, event_type: "wedding" });
  assert.equal(wedding.status, 201, JSON.stringify(wedding.body));

  const list = await request(app)
    .get(`/api/v1/families/${familyId}/events`)
    .set(authorized(token));
  assert.equal(list.status, 200);
  assert.equal(list.body.items.length, 2);
  assert.equal(list.body.items[0].id, birthday.body.event.id);
  assert.ok(list.body.items[1].days_until > list.body.items[0].days_until);

  const updated = await request(app)
    .patch(`/api/v1/families/${familyId}/events/${birthday.body.event.id}`)
    .set(authorized(token))
    .send({ title: "День рождения мамы и папы", event_type: "other" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.event.title, "День рождения мамы и папы");
  assert.equal(updated.body.event.event_type, "other");

  const customType = await request(app)
    .patch(`/api/v1/families/${familyId}/events/${birthday.body.event.id}`)
    .set(authorized(token))
    .send({ event_type: "День знакомства" });
  assert.equal(customType.status, 200, JSON.stringify(customType.body));
  assert.equal(customType.body.event.event_type, "День знакомства");

  const removed = await request(app)
    .delete(`/api/v1/families/${familyId}/events/${birthday.body.event.id}`)
    .set(authorized(token));
  assert.equal(removed.status, 200);
  assert.equal(removed.body.deleted, true);

  const missing = await request(app)
    .get(`/api/v1/families/${familyId}/events/${birthday.body.event.id}`)
    .set(authorized(token));
  assert.equal(missing.status, 404);

  const invalidDate = await request(app)
    .post(`/api/v1/families/${familyId}/events`)
    .set(authorized(token))
    .send({ title: "Ошибка", event_date: "not-a-date", event_type: "other" });
  assert.equal(invalidDate.status, 422);
});

test("расходы поддерживают CRUD, месячные суммы, бюджеты и импорт без дублей", async () => {
  const { token, familyId } = await ownerContext();
  const created = await request(app)
    .post(`/api/v1/families/${familyId}/expenses`)
    .set(authorized(token))
    .send({ item: "Молоко", category: "Продукты питания", amount: 120.50, date: "2026-11-24", quantity: 2, unit: "л" });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.expense.quantity, 2);

  const month = await request(app)
    .get(`/api/v1/families/${familyId}/expenses?month=2026-11`)
    .set(authorized(token));
  assert.equal(month.status, 200);
  assert.equal(month.body.total, 1);
  assert.equal(month.body.total_amount, 120.5);

  const updated = await request(app)
    .patch(`/api/v1/families/${familyId}/expenses/${created.body.expense.id}`)
    .set(authorized(token))
    .send({ amount: 125 });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.expense.amount, 125);

  const budgets = await request(app)
    .put(`/api/v1/families/${familyId}/expenses-budgets`)
    .set(authorized(token))
    .send({ budgets: [{ category: "Продукты питания", amount: 5000 }] });
  assert.equal(budgets.status, 200);
  assert.deepEqual(budgets.body.items, [{ category: "Продукты питания", amount: 5000 }]);

  const imported = await request(app)
    .post(`/api/v1/families/${familyId}/expenses/import`)
    .set(authorized(token))
    .send({ expenses: [{ id: "06488f55-e5a7-4b01-8c52-020ba778753b", item: "Билет", category: "Развлечения", amount: 1500, date: "2026-11-24", quantity: 1, unit: "шт" }] });
  assert.equal(imported.status, 200);
  assert.equal(imported.body.inserted, 1);

  const repeated = await request(app)
    .post(`/api/v1/families/${familyId}/expenses/import`)
    .set(authorized(token))
    .send({ expenses: [{ id: "06488f55-e5a7-4b01-8c52-020ba778753b", item: "Билет", category: "Развлечения", amount: 1500, date: "2026-11-24", quantity: 1, unit: "шт" }] });
  assert.equal(repeated.status, 200);
  assert.equal(repeated.body.inserted, 0);
  assert.equal(repeated.body.existing, 1);

  for (const item of ["Без внешнего ID 1", "Без внешнего ID 2"]) {
    const withoutExternalId = await request(app)
      .post(`/api/v1/families/${familyId}/expenses`)
      .set(authorized(token))
      .send({ item, category: "Прочее", amount: 10, date: "2026-11-28", quantity: 1, unit: "шт" });
    assert.equal(withoutExternalId.status, 201, JSON.stringify(withoutExternalId.body));
  }

  const removed = await request(app)
    .delete(`/api/v1/families/${familyId}/expenses/${created.body.expense.id}`)
    .set(authorized(token));
  assert.equal(removed.status, 200);
  assert.equal(removed.body.deleted, true);
});

test("пакетное добавление сохраняет несколько расходов одним запросом", async () => {
  const { token, familyId } = await ownerContext();
  const created = await request(app)
    .post(`/api/v1/families/${familyId}/expenses/batch`)
    .set(authorized(token))
    .send({ expenses: [
      { item: "Пакет: молоко", category: "Продукты питания", amount: 20, date: "2026-11-28", quantity: 1, unit: "шт" },
      { item: "Пакет: услуга", category: "Услуги", amount: 15, date: "2026-11-28", quantity: 1, unit: "шт" },
    ] });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.items.length, 2);

  const list = await request(app)
    .get(`/api/v1/families/${familyId}/expenses?search=${encodeURIComponent("Пакет")}`)
    .set(authorized(token));
  assert.equal(list.body.total, 2);
  assert.equal(list.body.total_amount, 35);
});

test("realtime уведомляет членов семьи об изменении расходов", async () => {
  const { token, familyId } = await ownerContext();
  const [{ createServer }, { WebSocket }, { setupRealtime }] = await Promise.all([
    import("node:http"),
    import("ws"),
    import("../src/config/realtime.js"),
  ]);
  const server = createServer(app);
  const closeRealtime = setupRealtime(server);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const client = new WebSocket(`ws://127.0.0.1:${address.port}/realtime`, ["family-auth", token]);

  try {
    await new Promise((resolve, reject) => {
      client.once("open", resolve);
      client.once("error", reject);
    });
    client.send(JSON.stringify({ type: "subscribe", family_id: familyId }));
    await new Promise(resolve => {
      client.once("message", data => {
        assert.equal(JSON.parse(data.toString()).type, "subscribed");
        resolve();
      });
    });

    const changed = new Promise(resolve => client.once("message", resolve));
    const created = await request(app)
      .post(`/api/v1/families/${familyId}/expenses`)
      .set(authorized(token))
      .send({ item: "Realtime", category: "Прочее", amount: 10, date: "2026-11-28", quantity: 1, unit: "шт" });
    assert.equal(created.status, 201);
    const message = JSON.parse((await changed).toString());
    assert.equal(message.type, "expenses:changed");
  } finally {
    client.close();
    closeRealtime();
    await new Promise(resolve => server.close(resolve));
  }
});

test("некорректные идентификаторы и пустые обновления отклоняются", async () => {
  const { token, familyId } = await ownerContext();
  const invalidId = await request(app)
    .get(`/api/v1/families/${familyId}/tasks/not-an-object-id`)
    .set(authorized(token));
  assert.equal(invalidId.status, 422);

  const emptyPatch = await request(app)
    .patch(`/api/v1/families/${familyId}/tasks/0123456789abcdef01234567`)
    .set(authorized(token))
    .send({});
  assert.equal(emptyPatch.status, 422);

  const unknownRoute = await request(app).get("/api/v1/does-not-exist");
  assert.equal(unknownRoute.status, 404);
  assert.equal(unknownRoute.body.error.code, "ROUTE_NOT_FOUND");
});
