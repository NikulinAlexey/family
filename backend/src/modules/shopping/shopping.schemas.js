import { z } from "zod";
import { familyParamsSchema } from "../../utils/schemas.js";

export { familyParamsSchema };

const idSchema = z.string().trim().min(1).max(100);

export const catalogSchema = z.object({
  categories: z.array(z.object({
    id: idSchema,
    name: z.string().trim().min(1, "Укажите название категории").max(80),
    items: z.array(z.object({
      id: idSchema,
      name: z.string().trim().min(1, "Укажите название продукта").max(200),
    })).max(300),
  })).min(1, "Добавьте хотя бы одну категорию").max(50),
});

export const shoppingListSchema = z.object({
  items: z.array(z.object({
    id: idSchema,
    name: z.string().trim().min(1).max(200),
    category: z.string().trim().min(1).max(80),
    checked: z.boolean(),
  })).max(1000),
});
