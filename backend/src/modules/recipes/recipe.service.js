import { Recipe } from "./recipe.model.js";
import { notFound } from "../../utils/AppError.js";

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listRecipes(familyId, options = {}) {
  const { search, tag, onlyFavorite = false, limit = 50, skip = 0 } = options;
  const filter = { family_id: familyId };

  if (search) {
    const pattern = escapeRegExp(search);
    filter.$or = [
      { title: { $regex: pattern, $options: "i" } },
      { description: { $regex: pattern, $options: "i" } },
    ];
  }
  if (tag) filter.tags = tag;
  if (onlyFavorite) filter.is_favorite = true;

  const [recipes, total] = await Promise.all([
    Recipe.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Recipe.countDocuments(filter),
  ]);
  return { items: recipes.map(recipe => recipe.toPublicJSON()), total, limit, skip };
}

export async function getRecipeById(familyId, recipeId) {
  const recipe = await Recipe.findOne({ _id: recipeId, family_id: familyId });
  if (!recipe) throw notFound("Рецепт не найден", "RECIPE_NOT_FOUND");
  return recipe.toPublicJSON();
}

export async function createRecipe(familyId, payload) {
  const recipe = await Recipe.create({ ...payload, family_id: familyId });
  return recipe.toPublicJSON();
}

export async function updateRecipe(familyId, recipeId, payload) {
  const recipe = await Recipe.findOne({ _id: recipeId, family_id: familyId });
  if (!recipe) throw notFound("Рецепт не найден", "RECIPE_NOT_FOUND");
  recipe.set(payload);
  await recipe.save();
  return recipe.toPublicJSON();
}

export async function deleteRecipe(familyId, recipeId) {
  const recipe = await Recipe.findOneAndDelete({ _id: recipeId, family_id: familyId });
  if (!recipe) throw notFound("Рецепт не найден", "RECIPE_NOT_FOUND");
  return { id: recipeId, deleted: true };
}
