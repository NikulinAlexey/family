import { z } from "zod";
import { objectIdSchema, familyParamsSchema } from "../../utils/schemas.js";

export { familyParamsSchema };

export const noteParamsSchema = z.object({
  familyId: objectIdSchema,
  noteId: objectIdSchema,
});

export const noteSchema = z.object({
  text: z.string().trim().min(1, "Введите текст заметки").max(2000),
});
