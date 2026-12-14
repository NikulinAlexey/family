import { z } from "zod";
import { objectIdSchema, familyParamsSchema } from "../../utils/schemas.js";

export { familyParamsSchema };

export const recipeParamsSchema = z.object({
  familyId: objectIdSchema,
  recipeId: objectIdSchema,
});

const ingredientSchema = z.object({
  name: z.string().trim().min(1, "Укажите название ингредиента").max(120),
  amount: z.string().trim().max(60).default(""),
});

const stepSchema = z.object({
  order: z.number().int().min(0),
  text: z.string().trim().min(1, "Опишите шаг").max(1000),
});

export const createRecipeSchema = z.object({
  title: z.string().trim().min(1, "Укажите название рецепта").max(200),
  description: z.string().trim().max(2000).default(""),
  ingredients: z.array(ingredientSchema).max(100).default([]),
  steps: z.array(stepSchema).max(100).default([]),
  cooking_minutes: z.number().int().min(0).max(10_000).nullable().default(null),
  servings: z.number().int().min(1).max(100).nullable().default(null),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  dish_type: z.enum(["breakfast", "main", "dessert", "drink"]).default("main"),
  is_favorite: z.boolean().default(false),
});

export const updateRecipeSchema = createRecipeSchema
  .partial()
  .refine(data => Object.keys(data).length > 0, { message: "Нет полей для обновления" });

export const listRecipesQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  tag: z.string().trim().max(40).optional(),
  only_favorite: z.enum(["true", "false"]).default("false").transform(value => value === "true"),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  skip: z.coerce.number().int().min(0).max(10_000).default(0),
});
