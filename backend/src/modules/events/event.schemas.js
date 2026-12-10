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
  recurrence_type: z.enum(["none", "yearly", "monthly", "interval"]).optional(),
  repeat_interval_days: z.number().int().min(1).max(3650).nullable(),
};

export const createEventSchema = z.object({
  ...eventFields,
  event_type: eventFields.event_type.default("other"),
  notes: eventFields.notes.default(""),
  is_recurring: eventFields.is_recurring.default(true),
  repeat_interval_days: eventFields.repeat_interval_days.default(null),
}).refine(data => data.recurrence_type !== "interval" || Number.isInteger(data.repeat_interval_days), {
  message: "Укажите количество дней для повторения",
  path: ["repeat_interval_days"],
});

export const updateEventSchema = z.object(eventFields)
  .partial()
  .refine(data => Object.keys(data).length > 0, { message: "Нет полей для обновления" })
  .refine(data => data.recurrence_type !== "interval" || Number.isInteger(data.repeat_interval_days), {
    message: "Укажите количество дней для повторения",
    path: ["repeat_interval_days"],
  });
