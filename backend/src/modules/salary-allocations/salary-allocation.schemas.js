import { z } from "zod";
import { familyParamsSchema } from "../../utils/schemas.js";

export { familyParamsSchema };

export const createSalaryAllocationsSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Некорректный месяц"),
  items: z.array(z.object({
    category: z.string().trim().min(1, "Укажите категорию").max(80),
    amount: z.number().positive("Сумма должна быть больше 0").max(100_000_000),
  })).min(1, "Нет сумм для распределения").max(100),
});
