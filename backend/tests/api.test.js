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
  assert.equal(list.body.items[0].category, "Без категории");
});

test("категории создаются вместе с задачами и обновляются у всей цепочки", async () => {
  const { token, familyId } = await ownerContext();
  const created = await request(app)
    .post(`/api/v1/families/${familyId}/tasks`)
    .set(authorized(token))
    .send({ texts: ["Купить ёлку", "Украсить ёлку"], category: "Новый год" });

  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.ok(created.body.items.every(task => task.category === "Новый год"));

  const updated = await request(app)
    .patch(`/api/v1/families/${familyId}/tasks/${created.body.items[0].id}`)
    .set(authorized(token))
    .send({ category: "Дом" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.task.category, "Дом");

  const secondStep = await request(app)
    .get(`/api/v1/families/${familyId}/tasks/${created.body.items[1].id}`)
    .set(authorized(token));
  assert.equal(secondStep.status, 200);
  assert.equal(secondStep.body.task.category, "Дом");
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
    dish_type: "main",
    is_favorite: true,
  };
  const created = await request(app)
    .post(`/api/v1/families/${familyId}/recipes`)
    .set(authorized(token))
    .send(payload);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const recipe = created.body.recipe;
  assert.equal(recipe.dish_type, "main");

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

test("разовые календарные заметки сохраняют исходную дату и не повторяются", async () => {
  const { token, familyId } = await ownerContext();
  const now = new Date();
  const noteDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));

  const created = await request(app)
    .post(`/api/v1/families/${familyId}/events`)
    .set(authorized(token))
    .send({ title: "Разовая заметка", event_date: noteDate, event_type: "other", is_recurring: false });

  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.event.is_recurring, false);
  assert.equal(created.body.event.days_until, -1);
  assert.equal(new Date(created.body.event.next_occurrence).toISOString(), noteDate.toISOString());

  const updated = await request(app)
    .patch(`/api/v1/families/${familyId}/events/${created.body.event.id}`)
    .set(authorized(token))
    .send({ notes: "Только текст изменился" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.event.is_recurring, false);
  assert.equal(updated.body.event.notes, "Только текст изменился");

  const list = await request(app)
    .get(`/api/v1/families/${familyId}/events`)
    .set(authorized(token));
  assert.equal(list.status, 200);
  assert.ok(list.body.items.some(item => item.id === created.body.event.id));
});

test("семейные заметки содержат только текст и поддерживают CRUD", async () => {
  const { token, familyId } = await ownerContext();
  const created = await request(app)
    .post(`/api/v1/families/${familyId}/notes`)
    .set(authorized(token))
    .send({ text: "Купить:\n— молоко\n— хлеб" });

  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.note.text, "Купить:\n— молоко\n— хлеб");

  const list = await request(app)
    .get(`/api/v1/families/${familyId}/notes`)
    .set(authorized(token));
  assert.equal(list.status, 200);
  assert.ok(list.body.items.some(note => note.id === created.body.note.id));

  const updated = await request(app)
    .patch(`/api/v1/families/${familyId}/notes/${created.body.note.id}`)
    .set(authorized(token))
    .send({ text: "Важная запись" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.note.text, "Важная запись");

  const removed = await request(app)
    .delete(`/api/v1/families/${familyId}/notes/${created.body.note.id}`)
    .set(authorized(token));
  assert.equal(removed.status, 200);
  assert.equal(removed.body.deleted, true);

  const empty = await request(app)
    .post(`/api/v1/families/${familyId}/notes`)
    .set(authorized(token))
    .send({ text: "   " });
  assert.equal(empty.status, 422);
});

test("события повторяются ежемесячно и через заданное число дней", async () => {
  const { token, familyId } = await ownerContext();
  const originalDate = new Date(Date.UTC(2024, 0, 31));
  const monthly = await request(app)
    .post(`/api/v1/families/${familyId}/events`)
    .set(authorized(token))
    .send({ title: "Оплата", event_date: originalDate, event_type: "payments", recurrence_type: "monthly" });

  assert.equal(monthly.status, 201, JSON.stringify(monthly.body));
  assert.equal(monthly.body.event.recurrence_type, "monthly");
  assert.ok(monthly.body.event.days_until >= 0 && monthly.body.event.days_until <= 31);

  const interval = await request(app)
    .post(`/api/v1/families/${familyId}/events`)
    .set(authorized(token))
    .send({ title: "Интервал", event_date: "2026-01-01", event_type: "other", recurrence_type: "interval", repeat_interval_days: 10 });

  assert.equal(interval.status, 201, JSON.stringify(interval.body));
  assert.equal(interval.body.event.recurrence_type, "interval");
  assert.equal(interval.body.event.repeat_interval_days, 10);
  assert.ok(interval.body.event.days_until >= 0 && interval.body.event.days_until < 10);

  const today = new Date();
  const exactDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 10));
  const exactOccurrence = await request(app)
    .post(`/api/v1/families/${familyId}/events`)
    .set(authorized(token))
    .send({ title: "Повторение сегодня", event_date: exactDate, event_type: "other", recurrence_type: "interval", repeat_interval_days: 10 });
  assert.equal(exactOccurrence.status, 201);
  assert.equal(exactOccurrence.body.event.days_until, 0);

  const updated = await request(app)
    .patch(`/api/v1/families/${familyId}/events/${monthly.body.event.id}`)
    .set(authorized(token))
    .send({ notes: "Текст изменился" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.event.recurrence_type, "monthly");

  const invalid = await request(app)
    .post(`/api/v1/families/${familyId}/events`)
    .set(authorized(token))
    .send({ title: "Без интервала", event_date: "2026-01-01", recurrence_type: "interval" });
  assert.equal(invalid.status, 422);
});

test("каталог покупок редактируется и формирует сохранённый список", async () => {
  const { token, familyId } = await ownerContext();
  const initial = await request(app)
    .get(`/api/v1/families/${familyId}/shopping/catalog`)
    .set(authorized(token));
  assert.equal(initial.status, 200, JSON.stringify(initial.body));
  assert.equal(initial.body.categories.length, 11);
  assert.ok(initial.body.categories[0].items.some(item => item.name === "Молоко"));

  const categories = [{
    id: "category-home",
    name: "Дом",
    items: [{ id: "item-soap", name: "Мыло" }, { id: "item-sponges", name: "Губки" }],
  }];
  const catalog = await request(app)
    .put(`/api/v1/families/${familyId}/shopping/catalog`)
    .set(authorized(token))
    .send({ categories });
  assert.equal(catalog.status, 200, JSON.stringify(catalog.body));
  assert.deepEqual(catalog.body.categories, categories);

  const items = [{ id: "item-soap", name: "Мыло", category: "Дом", checked: false }];
  const list = await request(app)
    .put(`/api/v1/families/${familyId}/shopping/list`)
    .set(authorized(token))
    .send({ items });
  assert.equal(list.status, 200, JSON.stringify(list.body));
  assert.deepEqual(list.body.items, items);

  const checked = await request(app)
    .put(`/api/v1/families/${familyId}/shopping/list`)
    .set(authorized(token))
    .send({ items: [{ ...items[0], checked: true }] });
  assert.equal(checked.body.items[0].checked, true);

  const cleared = await request(app)
    .delete(`/api/v1/families/${familyId}/shopping/list`)
    .set(authorized(token));
  assert.equal(cleared.status, 200);
  assert.deepEqual(cleared.body.items, []);
});

test("карточки контента создаются, перемещаются между колонками и удаляются", async () => {
  const { token, familyId } = await ownerContext();
  const created = await request(app)
    .post(`/api/v1/families/${familyId}/content`)
    .set(authorized(token))
    .send({ text: "Снять семейное видео", column: "idea" });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.item.column, "idea");

  const moved = await request(app)
    .patch(`/api/v1/families/${familyId}/content/${created.body.item.id}`)
    .set(authorized(token))
    .send({ column: "shooting" });
  assert.equal(moved.status, 200);
  assert.equal(moved.body.item.column, "shooting");

  const list = await request(app)
    .get(`/api/v1/families/${familyId}/content`)
    .set(authorized(token));
  assert.equal(list.status, 200);
  assert.ok(list.body.items.some(item => item.id === created.body.item.id && item.column === "shooting"));

  const removed = await request(app)
    .delete(`/api/v1/families/${familyId}/content/${created.body.item.id}`)
    .set(authorized(token));
  assert.equal(removed.status, 200);
  assert.equal(removed.body.deleted, true);

  const empty = await request(app)
    .post(`/api/v1/families/${familyId}/content`)
    .set(authorized(token))
    .send({ text: "   ", column: "idea" });
  assert.equal(empty.status, 422);
});

test("оформленные возвраты сохраняются и снимаются по дате", async () => {
  const { token, familyId } = await ownerContext();
  const completed = await request(app)
    .put(`/api/v1/families/${familyId}/refunds/2026-12-10`)
    .set(authorized(token))
    .send({ completed: true });
  assert.equal(completed.status, 200, JSON.stringify(completed.body));
  assert.equal(completed.body.completed, true);

  const list = await request(app)
    .get(`/api/v1/families/${familyId}/refunds`)
    .set(authorized(token));
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.items, [{ date: "2026-12-10", completed: true }]);

  const reopened = await request(app)
    .put(`/api/v1/families/${familyId}/refunds/2026-12-10`)
    .set(authorized(token))
    .send({ completed: false });
  assert.equal(reopened.status, 200);
  assert.equal(reopened.body.completed, false);

  const empty = await request(app)
    .get(`/api/v1/families/${familyId}/refunds`)
    .set(authorized(token));
  assert.deepEqual(empty.body.items, []);
});

test("записи сверх бюджета создаются, редактируются и удаляются", async () => {
  const { token, familyId } = await ownerContext();
  const created = await request(app)
    .post(`/api/v1/families/${familyId}/overspending`)
    .set(authorized(token))
    .send({ category: "Развлечения", amount: 1500, target_category: "Прочее" });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.entry.amount, 1500);

  const updated = await request(app)
    .patch(`/api/v1/families/${familyId}/overspending/${created.body.entry.id}`)
    .set(authorized(token))
    .send({ amount: 2000, target_category: "Накопления" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.entry.amount, 2000);
  assert.equal(updated.body.entry.target_category, "Накопления");

  const list = await request(app)
    .get(`/api/v1/families/${familyId}/overspending`)
    .set(authorized(token));
  assert.equal(list.status, 200);
  assert.equal(list.body.items.length, 1);

  const removed = await request(app)
    .delete(`/api/v1/families/${familyId}/overspending/${created.body.entry.id}`)
    .set(authorized(token));
  assert.equal(removed.status, 200);
  assert.equal(removed.body.deleted, true);
});

test("возврат делится на части, а превышение обновляет долг перед Основным", async () => {
  const { token, familyId } = await ownerContext();
  const payload = { date: "2026-12-10", account: "Леша", total: 1000, refunded_amount: 300, overbudget_amount: 200 };
  const created = await request(app)
    .put(`/api/v1/families/${familyId}/refunds/allocations`)
    .set(authorized(token))
    .send(payload);
  assert.equal(created.status, 200, JSON.stringify(created.body));
  assert.equal(created.body.refunded_amount, 300);

  const firstDebt = await request(app)
    .get(`/api/v1/families/${familyId}/overspending`)
    .set(authorized(token));
  assert.equal(firstDebt.body.items.length, 1);
  assert.equal(firstDebt.body.items[0].amount, 200);
  assert.equal(firstDebt.body.items[0].target_category, "Основное");

  const increased = await request(app)
    .put(`/api/v1/families/${familyId}/refunds/allocations`)
    .set(authorized(token))
    .send({ ...payload, refunded_amount: 400, overbudget_amount: 500, completed: true });
  assert.equal(increased.status, 200);
  assert.equal(increased.body.completed, true);

  const secondDebt = await request(app)
    .get(`/api/v1/families/${familyId}/overspending`)
    .set(authorized(token));
  assert.equal(secondDebt.body.items.length, 1);
  assert.equal(secondDebt.body.items[0].amount, 500);

  const allocations = await request(app)
    .get(`/api/v1/families/${familyId}/refunds/allocations`)
    .set(authorized(token));
  assert.equal(allocations.body.items[0].overbudget_amount, 500);

  const cleared = await request(app)
    .put(`/api/v1/families/${familyId}/refunds/allocations`)
    .set(authorized(token))
    .send({ ...payload, refunded_amount: 0, overbudget_amount: 0 });
  assert.equal(cleared.status, 200);

  const emptyDebt = await request(app)
    .get(`/api/v1/families/${familyId}/overspending`)
    .set(authorized(token));
  assert.deepEqual(emptyDebt.body.items, []);

  const invalid = await request(app)
    .put(`/api/v1/families/${familyId}/refunds/allocations`)
    .set(authorized(token))
    .send({ ...payload, refunded_amount: 900, overbudget_amount: 200 });
  assert.equal(invalid.status, 422);
});

test("распределения зарплаты сохраняются по месяцу и категориям", async () => {
  const { token, familyId } = await ownerContext();
  const created = await request(app)
    .post(`/api/v1/families/${familyId}/salary-allocations`)
    .set(authorized(token))
    .send({ month: "2026-12", items: [{ category: "Продукты питания", amount: 500 }, { category: "Одежда Леша", amount: 200 }] });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.items.length, 2);

  const list = await request(app)
    .get(`/api/v1/families/${familyId}/salary-allocations`)
    .set(authorized(token));
  assert.equal(list.status, 200);
  assert.ok(list.body.items.some(item => item.category === "Продукты питания" && item.amount === 500));
  assert.ok(list.body.items.some(item => item.category === "Одежда Леша" && item.amount === 200));

  const empty = await request(app)
    .post(`/api/v1/families/${familyId}/salary-allocations`)
    .set(authorized(token))
    .send({ month: "2026-12", items: [] });
  assert.equal(empty.status, 422);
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
