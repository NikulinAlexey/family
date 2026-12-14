import { z } from "zod";
import { objectIdSchema, familyParamsSchema } from "../../utils/schemas.js";

export { familyParamsSchema };

export const overspendParamsSchema = z.object({
  familyId: objectIdSchema,
  entryId: objectIdSchema,
});

export const createOverspendSchema = z.object({
  category: z.string().trim().min(1, "Выберите категорию").max(80),
  amount: z.number().positive("Сумма должна быть больше 0").max(100_000_000),
  target_category: z.string().trim().min(1, "Выберите категорию, которой должна").max(80),
});

export const updateOverspendSchema = createOverspendSchema.partial()
  .refine(data => Object.keys(data).length > 0, { message: "Нет полей для обновления" });
