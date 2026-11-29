import { z } from "zod";
import { objectIdSchema, familyParamsSchema } from "../../utils/schemas.js";

export { familyParamsSchema };

export const expenseParamsSchema = z.object({
  familyId: objectIdSchema,
  expenseId: objectIdSchema,
});

const expenseDateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Дата должна быть в формате ГГГГ-ММ-ДД")
  .refine(value => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Укажите существующую дату");

export const createExpenseSchema = z.object({
  item: z.string().trim().min(1, "Укажите название покупки").max(120),
  category: z.string().trim().min(1, "Выберите категорию").max(80),
  amount: z.number().positive("Сумма должна быть больше нуля").max(100_000_000),
  date: expenseDateSchema,
  quantity: z.number().positive("Количество должно быть больше нуля").max(1_000_000).default(1),
  unit: z.enum(["шт", "кг", "л"]).default("шт"),
});

export const updateExpenseSchema = createExpenseSchema
  .partial()
  .refine(data => Object.keys(data).length > 0, { message: "Нет полей для обновления" });

export const importExpensesSchema = z.object({
  expenses: z.array(createExpenseSchema.extend({ id: z.string().trim().min(1).max(100).optional() })).min(1).max(5000),
});

export const createExpensesBatchSchema = z.object({
  expenses: z.array(createExpenseSchema).min(1).max(100),
});

const monthSchema = z.string().regex(/^\d{4}-\d{2}$/, "Месяц должен быть в формате ГГГГ-ММ");

export const listExpensesQuerySchema = z.object({
  month: monthSchema.optional(),
  category: z.string().trim().max(80).optional(),
  search: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(5000).default(5000),
  skip: z.coerce.number().int().min(0).max(100_000).default(0),
});

export const updateBudgetsSchema = z.object({
  budgets: z.array(z.object({
    category: z.string().trim().min(1).max(80),
    amount: z.number().min(0).max(100_000_000),
  })).max(100).refine(items => new Set(items.map(item => item.category)).size === items.length, {
    message: "Категории бюджета не должны повторяться",
  }),
});
