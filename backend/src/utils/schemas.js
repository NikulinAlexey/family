import { z } from "zod";

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Некорректный идентификатор");

export const familyParamsSchema = z.object({ familyId: objectIdSchema });
