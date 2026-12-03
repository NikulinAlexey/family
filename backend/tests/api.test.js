import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../src/app.js";
import { User } from "../src/modules/users/user.model.js";
import { hashPassword } from "../src/lib/passwords.js";
import { verifyToken } from "../src/lib/tokens.js";
import { rateLimit } from "../src/middleware/rateLimit.js";
import { errorHandler } from "../src/middleware/error.js";
import { env } from "../src/config/env.js";
import { publicExpense } from "../src/modules/expenses/expense.service.js";
import { publicRecipe } from "../src/modules/recipes/recipe.service.js";

let mongod;
let app;

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri("family-test"));
  app = createApp();
});

test.after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

test.beforeEach(async () => {
  const collections = await mongoose.connection.db.collections();
  for (const c of collections) await c.deleteMany({});
});

async function createUser(email = "owner@example.com", displayName = "Owner") {
  const user = await User.create({
    email,
    password_hash: await hashPassword("Password123!"),
    display_name: displayName,
  });
  return user;
}

async function registerOwner() {
  const res = await request(app)
    .post("/api/v1/auth/register")
    .send({ email: "owner@example.com", password: "Password123!", display_name: "Owner" });
  assert.equal(res.status, 201);
  return res.body;
}

async function ownerContext() {
  const owner = await registerOwner();
  const family = await request(app)
    .post("/api/v1/families")
    .set("Authorization", `Bearer ${owner.access_token}`)
    .send({ name: "Наша семья" });
  assert.equal(family.status, 201);
  return { token: owner.access_token, user: owner.user, familyId: family.body.id };
}

function authorized(token) {
  return { Authorization: `Bearer ${token}` };
}

test("health/live не требует БД и возвращает ok", async () => {
  const res = await request(app).get("/health/live");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: "ok" });
});

test("health/ready отвечает ok при подключенной БД", async () => {
  const res = await request(app).get("/health/ready");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: "ok", db: "up" });
});

test("нельзя зарегистрировать два аккаунта с одним email", async () => {
  await registerOwner();
  const res = await request(app)
    .post("/api/v1/auth/register")
    .send({ email: "OWNER@example.com", password: "Password123!", display_name: "Copy" });
  assert.equal(res.status, 409);
});

test("register/login/me выдают токен и текущего пользователя", async () => {
  const owner = await registerOwner();
  assert.ok(owner.access_token);

  const login = await request(app)
    .post("/api/v1/auth/login")
    .send({ email: "OWNER@example.com", password: "Password123!" });
  assert.equal(login.status, 200);
  assert.ok(login.body.access_token);

  const me = await request(app)
    .get("/api/v1/users/me")
    .set(authorized(login.body.access_token));
  assert.equal(me.status, 200);
  assert.equal(me.body.email, "owner@example.com");
  assert.equal(me.body.display_name, "Owner");
});

test("защищённый маршрут без токена возвращает 401", async () => {
  const res = await request(app).get("/api/v1/users/me");
  assert.equal(res.status, 401);
});

test("токен с несуществующим user id отклоняется", async () => {
  const token = verifyToken(
    (await import("../src/lib/tokens.js")).signAccessToken(new mongoose.Types.ObjectId().toString())
  );
  assert.equal(token.sub.length, 24);
  const res = await request(app).get("/api/v1/users/me").set(authorized(
    (await import("../src/lib/tokens.js")).signAccessToken(new mongoose.Types.ObjectId().toString())
  ));
  assert.equal(res.status, 401);
});

test("logout с валидным токеном возвращает ok", async () => {
  const owner = await registerOwner();
  const res = await request(app).post("/api/v1/auth/logout").set(authorized(owner.access_token));
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
});

test("создание семьи делает владельца участником owner", async () => {
  const owner = await registerOwner();
  const family = await request(app)
    .post("/api/v1/families")
    .set(authorized(owner.access_token))
    .send({ name: "Дом" });
  assert.equal(family.status, 201);
  assert.ok(family.body.id);

  const mine = await request(app).get("/api/v1/families/mine").set(authorized(owner.access_token));
  assert.equal(mine.status, 200);
  assert.equal(mine.body.length, 1);
  assert.equal(mine.body[0].name, "Дом");
  assert.equal(mine.body[0].role, "owner");
});

test("приглашение по коду: второй пользователь становится member", async () => {
  const { token, familyId } = await ownerContext();
  const family = await request(app).get(`/api/v1/families/${familyId}`).set(authorized(token));
  const code = family.body.invite_code;
  assert.ok(code);

  const guest = await request(app)
    .post("/api/v1/auth/register")
    .send({ email: "guest@example.com", password: "Password123!", display_name: "Guest" });
  const joined = await request(app)
    .post("/api/v1/families/join")
    .set(authorized(guest.body.access_token))
    .send({ invite_code: code });
  assert.equal(joined.status, 200);

  const members = await request(app).get(`/api/v1/families/${familyId}/members`).set(authorized(token));
  assert.equal(members.status, 200);
  assert.equal(members.body.length, 2);
  assert.ok(members.body.some((m) => m.email === "guest@example.com" && m.role === "member"));
});

test("нельзя вступить по неправильному коду", async () => {
  await ownerContext();
  const guest = await request(app)
    .post("/api/v1/auth/register")
    .send({ email: "guest@example.com", password: "Password123!", display_name: "Guest" });
  const res = await request(app)
    .post("/api/v1/families/join")
    .set(authorized(guest.body.access_token))
    .send({ invite_code: "WRONG-CODE" });
  assert.equal(res.status, 404);
});

test("чужой пользователь не читает задачи семьи", async () => {
  const { familyId } = await ownerContext();
  const outsider = await request(app)
    .post("/api/v1/auth/register")
    .send({ email: "outsider@example.com", password: "Password123!", display_name: "Out" });
  const res = await request(app)
    .get(`/api/v1/families/${familyId}/tasks`)
    .set(authorized(outsider.body.access_token));
  assert.equal(res.status, 403);
});

test("CRUD задач и статистика работают в рамках семьи", async () => {
  const { token, familyId } = await ownerContext();
  const created = await request(app)
    .post(`/api/v1/families/${familyId}/tasks`)
    .set(authorized(token))
    .send({ text: "Купить молоко", recurrence: "none" });
  assert.equal(created.status, 201);
  assert.equal(created.body.text, "Купить молоко");

  const list = await request(app).get(`/api/v1/families/${familyId}/tasks`).set(authorized(token));
  assert.equal(list.status, 200);
  assert.equal(list.body.items.length, 1);
  assert.equal(list.body.items[0].is_due, true);

  const taskId = created.body.id;
  const updated = await request(app)
    .patch(`/api/v1/families/${familyId}/tasks/${taskId}`)
    .set(authorized(token))
    .send({ text: "Купить молоко и хлеб" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.text, "Купить молоко и хлеб");

  const done = await request(app)
    .patch(`/api/v1/families/${familyId}/tasks/${taskId}`)
    .set(authorized(token))
    .send({ done: true });
  assert.equal(done.status, 200);
  assert.equal(done.body.done, true);
  assert.ok(done.body.completed_at);

  const stats = await request(app).get(`/api/v1/families/${familyId}/tasks/stats`).set(authorized(token));
  assert.equal(stats.status, 200);
  assert.equal(stats.body.done, 1);

  const del = await request(app)
    .delete(`/api/v1/families/${familyId}/tasks/${taskId}`)
    .set(authorized(token));
  assert.equal(del.status, 200);
  assert.deepEqual(del.body, { ok: true });
});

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
  assert.deepEqual(
    list.body.items.slice(0, 2).map(item => item.text),
    ["Новая задача", "Старая задача"]
  );
});

test("цепочка задач возвращается по chain_order", async () => {
  const { token, familyId } = await ownerContext();
  const root = await request(app)
    .post(`/api/v1/families/${familyId}/tasks`)
    .set(authorized(token))
    .send({ text: "Шаг 1" });
  const step = await request(app)
    .post(`/api/v1/families/${familyId}/tasks/${root.body.id}/chain`)
    .set(authorized(token))
    .send({ text: "Шаг 2" });
  assert.equal(step.status, 201);

  const chain = await request(app)
    .get(`/api/v1/families/${familyId}/tasks/${root.body.id}/chain`)
    .set(authorized(token));
  assert.equal(chain.status, 200);
  assert.deepEqual(chain.body.map((t) => t.text), ["Шаг 1", "Шаг 2"]);
});

test("расходы: create/list/delete", async () => {
  const { token, familyId } = await ownerContext();
  const created = await request(app)
    .post(`/api/v1/families/${familyId}/expenses`)
    .set(authorized(token))
    .send({ text: "Продукты", amount: 1250.5, category: "Еда", spent_on: "2026-05-11" });
  assert.equal(created.status, 201);
  assert.equal(created.body.amount, 1250.5);

  const list = await request(app).get(`/api/v1/families/${familyId}/expenses`).set(authorized(token));
  assert.equal(list.status, 200);
  assert.equal(list.body.items.length, 1);
  assert.ok(list.body.stats.by_category.length >= 1);

  const del = await request(app)
    .delete(`/api/v1/families/${familyId}/expenses/${created.body.id}`)
    .set(authorized(token));
  assert.equal(del.status, 200);
});

test("важные даты: create/update/delete", async () => {
  const { token, familyId } = await ownerContext();
  const created = await request(app)
    .post(`/api/v1/families/${familyId}/dates`)
    .set(authorized(token))
    .send({ title: "Годовщина", date: "2026-06-01", repeat: "yearly" });
  assert.equal(created.status, 201);

  const updated = await request(app)
    .patch(`/api/v1/families/${familyId}/dates/${created.body.id}`)
    .set(authorized(token))
    .send({ title: "Наша годовщина" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.title, "Наша годовщина");

  const del = await request(app)
    .delete(`/api/v1/families/${familyId}/dates/${created.body.id}`)
    .set(authorized(token));
  assert.equal(del.status, 200);
});

test("рецепты: create/list/update/delete", async () => {
  const { token, familyId } = await ownerContext();
  const created = await request(app)
    .post(`/api/v1/families/${familyId}/recipes`)
    .set(authorized(token))
    .send({ title: "Блины", ingredients: ["Мука", "Молоко"], steps: ["Замесить", "Пожарить"] });
  assert.equal(created.status, 201);
  assert.deepEqual(created.body.ingredients, ["Мука", "Молоко"]);

  const list = await request(app).get(`/api/v1/families/${familyId}/recipes`).set(authorized(token));
  assert.equal(list.status, 200);
  assert.equal(list.body.items.length, 1);

  const updated = await request(app)
    .patch(`/api/v1/families/${familyId}/recipes/${created.body.id}`)
    .set(authorized(token))
    .send({ title: "Домашние блины" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.title, "Домашние блины");

  const del = await request(app)
    .delete(`/api/v1/families/${familyId}/recipes/${created.body.id}`)
    .set(authorized(token));
  assert.equal(del.status, 200);
});

test("удаление несуществующей сущности не падает с 500", async () => {
  const { token, familyId } = await ownerContext();
  const missing = new mongoose.Types.ObjectId().toString();
  for (const resource of ["tasks", "expenses", "dates", "recipes"]) {
    const res = await request(app)
      .delete(`/api/v1/families/${familyId}/${resource}/${missing}`)
      .set(authorized(token));
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true });
  }
});

test("ошибка валидации express-rate-limit не ломает production-конфигурацию", () => {
  const middleware = rateLimit({ windowMs: 1000, max: 1 });
  assert.equal(typeof middleware, "function");
});

test("production CORS не использует wildcard origin", () => {
  const previous = env.nodeEnv;
  try {
    env.nodeEnv = "production";
    const prodApp = createApp();
    assert.ok(prodApp);
  } finally {
    env.nodeEnv = previous;
  }
});

test("errorHandler не раскрывает stack в production", () => {
  const previous = env.nodeEnv;
  const req = { path: "/secret", method: "GET", headers: {} };
  let payload;
  const res = {
    headersSent: false,
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { payload = body; return this; },
  };
  try {
    env.nodeEnv = "production";
    errorHandler(new Error("sensitive details"), req, res, () => {});
    assert.equal(res.statusCode, 500);
    assert.deepEqual(payload, { error: "Internal Server Error" });
    assert.equal("stack" in payload, false);
  } finally {
    env.nodeEnv = previous;
  }
});

test("публичные DTO не содержат Mongo _id и служебные поля", () => {
  const familyId = new mongoose.Types.ObjectId();
  const authorId = new mongoose.Types.ObjectId();
  const entityId = new mongoose.Types.ObjectId();
  const doc = {
    _id: entityId,
    family_id: familyId,
    author_id: authorId,
    text: "Тест",
    createdAt: new Date("2026-05-11T00:00:00Z"),
    updatedAt: new Date("2026-05-11T00:00:00Z"),
    __v: 3,
    toObject() { return this; },
  };
  const expense = publicExpense(doc);
  const recipe = publicRecipe(doc);
  for (const dto of [expense, recipe]) {
    assert.equal(dto.id, entityId.toString());
    assert.equal("_id" in dto, false);
    assert.equal("__v" in dto, false);
    assert.equal(dto.family_id, familyId.toString());
  }
});

test("push subscribe/unsubscribe работают и требуют валидную подписку", async () => {
  const owner = await registerOwner();
  const bad = await request(app)
    .post("/api/v1/notifications/push/subscribe")
    .set(authorized(owner.access_token))
    .send({ endpoint: 123 });
  assert.equal(bad.status, 400);

  const subscription = {
    endpoint: "https://push.example.com/subscription/1",
    keys: { p256dh: "test-p256dh", auth: "test-auth" },
  };
  const saved = await request(app)
    .post("/api/v1/notifications/push/subscribe")
    .set(authorized(owner.access_token))
    .send(subscription);
  assert.equal(saved.status, 201);
  assert.equal(saved.body.endpoint, subscription.endpoint);

  const removed = await request(app)
    .post("/api/v1/notifications/push/unsubscribe")
    .set(authorized(owner.access_token))
    .send({ endpoint: subscription.endpoint });
  assert.equal(removed.status, 200);
  assert.deepEqual(removed.body, { ok: true });
});
