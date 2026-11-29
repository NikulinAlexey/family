import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { loadUser } from "../users/user.middleware.js";
import { withFamily } from "../families/family.middleware.js";
import {
  recipeParamsSchema,
  familyParamsSchema,
  createRecipeSchema,
  updateRecipeSchema,
  listRecipesQuerySchema,
} from "./recipe.schemas.js";
import * as recipeService from "./recipe.service.js";

const router = Router();

router.use(authenticate, loadUser);

/**
 * GET /api/v1/families/:familyId/recipes
 * Список рецептов. Поддерживает ?search=, ?tag=, ?only_favorite=true.
 */
router.get(
  "/:familyId/recipes",
  validate({ params: familyParamsSchema, query: listRecipesQuerySchema }),
  withFamily,
  async (req, res) => {
    const result = await recipeService.listRecipes(req.familyId, {
      search: req.query.search,
      tag: req.query.tag,
      onlyFavorite: req.query.only_favorite,
      limit: req.query.limit,
      skip: req.query.skip,
    });
    res.json(result);
  },
);

/**
 * POST /api/v1/families/:familyId/recipes
 * Создание рецепта.
 */
router.post(
  "/:familyId/recipes",
  validate({ params: familyParamsSchema, body: createRecipeSchema }),
  withFamily,
  async (req, res) => {
    const recipe = await recipeService.createRecipe(req.familyId, req.body);
    res.status(201).json({ recipe });
  },
);

/**
 * GET /api/v1/families/:familyId/recipes/:recipeId
 * Один рецепт.
 */
router.get(
  "/:familyId/recipes/:recipeId",
  validate({ params: recipeParamsSchema }),
  withFamily,
  async (req, res) => {
    const recipe = await recipeService.getRecipeById(req.familyId, req.params.recipeId);
    res.json({ recipe });
  },
);

/**
 * PATCH /api/v1/families/:familyId/recipes/:recipeId
 * Обновление рецепта.
 */
router.patch(
  "/:familyId/recipes/:recipeId",
  validate({ params: recipeParamsSchema, body: updateRecipeSchema }),
  withFamily,
  async (req, res) => {
    const recipe = await recipeService.updateRecipe(req.familyId, req.params.recipeId, req.body);
    res.json({ recipe });
  },
);

/**
 * DELETE /api/v1/families/:familyId/recipes/:recipeId
 * Удаление рецепта.
 */
router.delete(
  "/:familyId/recipes/:recipeId",
  validate({ params: recipeParamsSchema }),
  withFamily,
  async (req, res) => {
    const result = await recipeService.deleteRecipe(req.familyId, req.params.recipeId);
    res.json(result);
  },
);

export default router;
