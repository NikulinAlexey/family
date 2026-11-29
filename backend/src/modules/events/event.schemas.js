import { z } from "zod";
import { objectIdSchema, familyParamsSchema } from "../../utils/schemas.js";

export { familyParamsSchema };

export const eventParamsSchema = z.object({
  familyId: objectIdSchema,
  eventId: objectIdSchema,
});

export const createEventSchema = z.object({
  title: z.string().trim().min(1, "Укажите название события").max(120),
  event_date: z.coerce.date(),
  event_type: z.enum(["birthday", "wedding", "other"]).default("other"),
  notes: z.string().trim().max(500).default(""),
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine(data => Object.keys(data).length > 0, { message: "Нет полей для обновления" });
