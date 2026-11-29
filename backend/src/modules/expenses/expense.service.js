import mongoose from "mongoose";
import { createHash } from "node:crypto";
import { Expense } from "./expense.model.js";
import { FamilyBudget } from "./budget.model.js";
import { notFound } from "../../utils/AppError.js";
import { withTransaction } from "../../config/transactions.js";

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function monthRange(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  return {
    $gte: new Date(Date.UTC(year, monthNumber - 1, 1)),
    $lt: new Date(Date.UTC(year, monthNumber, 1)),
  };
}

export async function listExpenses(familyId, options = {}) {
  const { month, category, search, limit = 5000, skip = 0 } = options;
  const filter = { family_id: familyId };
  if (month) filter.date = monthRange(month);
  if (category) filter.category = category;
  if (search) filter.item = { $regex: escapeRegExp(search), $options: "i" };

  const [expenses, total, amount] = await Promise.all([
    Expense.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit),
    Expense.countDocuments(filter),
    Expense.aggregate([
      { $match: { ...filter, family_id: new mongoose.Types.ObjectId(familyId) } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
  ]);

  return {
    items: expenses.map(expense => expense.toPublicJSON()),
    total,
    total_amount: amount[0]?.total || 0,
    limit,
    skip,
  };
}

export async function createExpense(familyId, userId, payload) {
  const expense = await Expense.create({ ...payload, family_id: familyId, created_by: userId });
  return expense.toPublicJSON();
}

export async function createExpensesBatch(familyId, userId, expenses) {
  return withTransaction(async session => {
    const created = await Expense.insertMany(
      expenses.map(expense => ({ ...expense, family_id: familyId, created_by: userId })),
      { session },
    );
    return created.map(expense => expense.toPublicJSON());
  });
}

export async function updateExpense(familyId, expenseId, payload) {
  const expense = await Expense.findOne({ _id: expenseId, family_id: familyId });
  if (!expense) throw notFound("Расход не найден", "EXPENSE_NOT_FOUND");
  expense.set(payload);
  await expense.save();
  return expense.toPublicJSON();
}

export async function deleteExpense(familyId, expenseId) {
  const expense = await Expense.findOneAndDelete({ _id: expenseId, family_id: familyId });
  if (!expense) throw notFound("Расход не найден", "EXPENSE_NOT_FOUND");
  return { id: expenseId, deleted: true };
}

export async function ensureExpenseIndexes() {
  await Expense.syncIndexes();
}

export async function importExpenses(familyId, expenses) {
  const operations = expenses.map(expense => {
    const externalId = expense.id || createHash("sha256").update(JSON.stringify(expense)).digest("hex");
    return {
      updateOne: {
        filter: { family_id: familyId, external_id: externalId },
        update: {
          $setOnInsert: {
            family_id: familyId,
            external_id: externalId,
            item: expense.item,
            category: expense.category,
            amount: expense.amount,
            date: expense.date,
            quantity: expense.quantity,
            unit: expense.unit,
          },
        },
        upsert: true,
      },
    };
  });
  const result = await Expense.bulkWrite(operations, { ordered: false });
  return {
    received: expenses.length,
    inserted: result.upsertedCount,
    existing: result.matchedCount,
  };
}

export async function listBudgets(familyId) {
  const budget = await FamilyBudget.findOne({ family_id: familyId });
  return (budget?.categories || [])
    .map(item => ({ category: item.category, amount: item.amount }))
    .sort((a, b) => a.category.localeCompare(b.category, "ru"));
}

export async function updateBudgets(familyId, budgets) {
  await FamilyBudget.findOneAndUpdate(
    { family_id: familyId },
    { $set: { categories: budgets.filter(item => item.amount > 0) } },
    { upsert: true, returnDocument: "after", runValidators: true },
  );
  return listBudgets(familyId);
}
