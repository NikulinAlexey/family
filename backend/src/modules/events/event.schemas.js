import { z } from "zod";
import { objectIdSchema, familyParamsSchema } from "../../utils/schemas.js";

export { familyParamsSchema };

export const eventParamsSchema = z.object({
  familyId: objectIdSchema,
  eventId: objectIdSchema,
});

const eventFields = {
  title: z.string().trim().min(1, "Укажите название события").max(120),
  event_date: z.coerce.date(),
  event_type: z.string().trim().min(1, "Укажите тип события").max(60),
  notes: z.string().trim().max(500),
  is_recurring: z.boolean(),
};

export const createEventSchema = z.object({
  ...eventFields,
  event_type: eventFields.event_type.default("other"),
  notes: eventFields.notes.default(""),
  is_recurring: eventFields.is_recurring.default(true),
});

export const updateEventSchema = z.object(eventFields)
  .partial()
  .refine(data => Object.keys(data).length > 0, { message: "Нет полей для обновления" });
