import { z } from "zod";
import { familyParamsSchema } from "../../utils/schemas.js";

export { familyParamsSchema };

export const refundParamsSchema = familyParamsSchema.extend({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Некорректная дата"),
});

export const updateRefundStatusSchema = z.object({
  completed: z.boolean(),
});

export const updateRefundAllocationSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Некорректная дата"),
  account: z.string().trim().min(1, "Укажите счёт").max(80),
  total: z.number().positive("Сумма должна быть больше 0").max(100_000_000),
  refunded_amount: z.number().min(0).max(100_000_000),
  overbudget_amount: z.number().min(0).max(100_000_000),
  completed: z.boolean().default(false),
}).refine(data => data.refunded_amount + data.overbudget_amount <= data.total, {
  message: "Распределённая сумма превышает расходы по счёту",
  path: ["overbudget_amount"],
});
