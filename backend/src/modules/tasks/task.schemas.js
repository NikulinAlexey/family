import { z } from "zod";
import { objectIdSchema, familyParamsSchema } from "../../utils/schemas.js";

export { familyParamsSchema };

export const taskParamsSchema = z.object({
  familyId: objectIdSchema,
  taskId: objectIdSchema,
});

export const createTaskSchema = z
  .object({
    text: z.string().trim().min(1, "Введите текст задания").max(500).optional(),
    texts: z.array(z.string().trim().min(1).max(500)).min(1).max(20).optional(),
    category: z.string().trim().min(1, "Укажите категорию").max(60).optional(),
    repeat_days: z.number().int().min(1).max(365).nullable().optional(),
    urgency: z.enum(["not_urgent", "urgent"]).optional(),
  })
  .refine(data => Boolean(data.text) !== Boolean(data.texts?.length), {
    message: "Укажите либо text, либо texts",
    path: ["text"],
  });

export const updateTaskSchema = z
  .object({
    text: z.string().trim().min(1, "Введите текст задания").max(500).optional(),
    category: z.string().trim().min(1, "Укажите категорию").max(60).optional(),
    repeat_days: z.number().int().min(1).max(365).nullable().optional(),
    urgency: z.enum(["not_urgent", "urgent"]).optional(),
  })
  .refine(data => Object.keys(data).length > 0, { message: "Нет полей для обновления" });

export const listTasksQuerySchema = z.object({
  only_due: z.enum(["true", "false"]).default("false").transform(value => value === "true"),
});

export const historyQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  skip: z.coerce.number().int().min(0).max(10_000).default(0),
});
