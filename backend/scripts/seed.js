import { connectDatabase, disconnectDatabase, mongoose } from "../src/config/db.js";
import { logger } from "../src/config/logger.js";
import { User } from "../src/modules/users/user.model.js";
import { Family } from "../src/modules/families/family.model.js";
import { Task } from "../src/modules/tasks/task.model.js";
import { TaskHistory } from "../src/modules/tasks/taskHistory.model.js";
import { Recipe } from "../src/modules/recipes/recipe.model.js";
import { env } from "../src/config/env.js";

if (env.NODE_ENV === "production") {
  throw new Error("Seed удаляет данные и запрещён в production");
}

/**
 * Заполнение базы тестовыми данными.
 * Запуск: npm run seed
 *
 * Создаёт демонстрационного пользователя, семью, задачи и рецепт.
 * Использовать только в локальной базе разработки: существующие данные удаляются.
 */
const DAY_MS = 24 * 60 * 60 * 1000;

async function seed() {
  await connectDatabase();
  logger.info("Очистка коллекций…");
  await Promise.all([
    User.deleteMany({}),
    Family.deleteMany({}),
    Task.deleteMany({}),
    TaskHistory.deleteMany({}),
    Recipe.deleteMany({}),
  ]);

  const user = await User.create({
    email: "family@example.com",
    name: "Семья",
    passwordHash: "password123",
  });

  const family = await Family.create({
    name: "Наша семья",
    owner_id: user._id,
    members: [{ user_id: user._id, role: "owner", joined_at: new Date() }],
    invite_code: "FAMILY1",
  });

  const now = Date.now();
  const tasks = await Task.insertMany([
    {
      text: "Помыть посуду",
      family_id: family._id,
      createdAt: new Date(now - DAY_MS),
    },
    {
      text: "Сделать уроки",
      family_id: family._id,
      createdAt: new Date(now - 2 * DAY_MS),
      repeat_days: 1,
      completed_dates: [new Date(now - 3 * DAY_MS), new Date(now - 2 * DAY_MS)],
    },
    {
      text: "Погулять с собакой",
      family_id: family._id,
      createdAt: new Date(now - 3 * DAY_MS),
      repeat_days: 7,
      completed_dates: [new Date(now - 10 * DAY_MS)],
    },
    {
      text: "Срочно: вызвать мастера",
      family_id: family._id,
      createdAt: new Date(now - 5 * DAY_MS),
      urgency: "urgent",
      urgent_started_at: new Date(now - 5 * DAY_MS),
    },
  ]);

  // Цепочка заданий: видна только первая невыполненная.
  await Task.insertMany([
    {
      text: "Купить продукты",
      family_id: family._id,
      chain_id: "chain_demo",
      chain_order: 0,
      chain_done: false,
    },
    {
      text: "Приготовить ужин",
      family_id: family._id,
      chain_id: "chain_demo",
      chain_order: 1,
      chain_done: false,
    },
  ]);

  await TaskHistory.insertMany([
    {
      task_id: tasks[0]._id,
      family_id: family._id,
      text: "Помыть посуду",
      completed_at: new Date(now - 3_600_000),
    },
    {
      task_id: tasks[1]._id,
      family_id: family._id,
      text: "Сделать уроки",
      completed_at: new Date(now - 7_200_000),
    },
  ]);

  await Recipe.create({
    family_id: family._id,
    title: "Борщ",
    description: "Классический домашний борщ",
    ingredients: [
      { name: "Свёкла", amount: "2 шт." },
      { name: "Капуста", amount: "300 г" },
      { name: "Мясо", amount: "500 г" },
    ],
    steps: [
      { order: 0, text: "Отварить мясо 1,5 часа" },
      { order: 1, text: "Нарезать овощи и обжарить" },
      { order: 2, text: "Соединить с бульоном и варить 40 минут" },
    ],
    cooking_minutes: 120,
    servings: 6,
    tags: ["суп", "домашнее"],
    is_favorite: true,
  });

  logger.info(
    {
      user: user.email,
      password: "password123",
      familyId: family._id.toString(),
    },
    "Тестовые данные созданы",
  );
}

seed()
  .then(async () => {
    await disconnectDatabase();
    logger.info("Готово");
    process.exit(0);
  })
  .catch(async error => {
    logger.error({ err: error }, "Ошибка заполнения данных");
    await mongoose.connection.close().catch(() => {});
    process.exit(1);
  });
