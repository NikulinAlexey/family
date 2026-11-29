import "dotenv/config";
import mongoose from "mongoose";
import { readFile } from "node:fs/promises";
import { Family } from "../src/modules/families/family.model.js";
import { importExpensesSchema } from "../src/modules/expenses/expense.schemas.js";
import { importExpenses } from "../src/modules/expenses/expense.service.js";

function argument(name) {
  const prefix = `--${name}=`;
  return process.argv.slice(2).find(value => value.startsWith(prefix))?.slice(prefix.length);
}

async function findFamily() {
  const familyId = argument("family-id");
  const familyName = argument("family");
  if (familyId) return Family.findById(familyId);
  if (familyName) return Family.findOne({ name: familyName });

  const families = await Family.find().sort({ createdAt: 1 });
  if (families.length === 1) return families[0];
  if (!families.length) throw new Error("Сначала зарегистрируйте пользователя и создайте семью");
  throw new Error("Несколько семей. Добавьте --family-id=ID или --family=НАЗВАНИЕ. Список: npm run seed:expenses -- --list");
}

async function run() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI не задан");
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    if (process.argv.includes("--list")) {
      const families = await Family.find().sort({ createdAt: 1 });
      families.forEach(family => console.log(`${family.id}\t${family.name}`));
      return;
    }

    const file = argument("file") || new URL("./data/expenses.seed.json", import.meta.url);
    const data = JSON.parse(await readFile(file, "utf8"));
    const { expenses } = importExpensesSchema.parse(data);
    const family = await findFamily();
    if (!family) throw new Error("Семья не найдена");
    const result = await importExpenses(family.id, expenses);
    console.log(`Семья: ${family.name}. Получено: ${result.received}, добавлено: ${result.inserted}, уже существовало: ${result.existing}.`);
  } finally {
    await mongoose.disconnect();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
