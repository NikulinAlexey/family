import { z } from "zod";
import { familyParamsSchema } from "../../utils/schemas.js";

export { familyParamsSchema };

export const refundParamsSchema = familyParamsSchema.extend({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Некорректная дата"),
});

export const updateRefundStatusSchema = z.object({
  completed: z.boolean(),
});
