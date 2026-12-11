import { z } from "zod";
import { objectIdSchema, familyParamsSchema } from "../../utils/schemas.js";
import { CONTENT_COLUMNS } from "./content.model.js";

export { familyParamsSchema };

export const contentParamsSchema = z.object({
  familyId: objectIdSchema,
  itemId: objectIdSchema,
});

export const createContentItemSchema = z.object({
  text: z.string().trim().min(1, "Введите текст задачи").max(1000),
  column: z.enum(CONTENT_COLUMNS).default("idea"),
});

export const updateContentItemSchema = z.object({
  text: z.string().trim().min(1, "Введите текст задачи").max(1000).optional(),
  column: z.enum(CONTENT_COLUMNS).optional(),
}).refine(data => Object.keys(data).length > 0, { message: "Нет полей для обновления" });
