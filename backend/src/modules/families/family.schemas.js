import { z } from "zod";
import { objectIdSchema } from "../../utils/schemas.js";

export const familyParamsSchema = z.object({ familyId: objectIdSchema });

export const createFamilySchema = z.object({
  name: z.string().trim().min(1, "Укажите название семьи").max(120),
});
