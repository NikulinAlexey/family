import mongoose from "mongoose";

/**
 * Рецепт семьи.
 * Заготовка раздела «Рецепты»: модель описана целиком, чтобы фронт мог
 * начать работу с API до появления UI-экранов.
 */
const ingredientSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    amount: { type: String, trim: true, maxlength: 60, default: "" },
  },
  { _id: false },
);

const stepSchema = new mongoose.Schema(
  {
    order: { type: Number, required: true },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { _id: false },
);

const recipeSchema = new mongoose.Schema(
  {
    family_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Family",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    ingredients: { type: [ingredientSchema], default: [] },
    steps: { type: [stepSchema], default: [] },
    cooking_minutes: { type: Number, min: 0, max: 10_000, default: null },
    servings: { type: Number, min: 1, max: 100, default: null },
    tags: { type: [String], default: [], index: true },
    dish_type: { type: String, enum: ["breakfast", "main", "dessert", "drink"], default: "main" },
    is_favorite: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

recipeSchema.index({ family_id: 1, title: 1 });

recipeSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    family_id: this.family_id.toString(),
    title: this.title,
    description: this.description,
    ingredients: this.ingredients.map(item => ({ name: item.name, amount: item.amount })),
    steps: this.steps.map(step => ({ order: step.order, text: step.text })),
    cooking_minutes: this.cooking_minutes ?? null,
    servings: this.servings ?? null,
    tags: this.tags,
    dish_type: this.dish_type || "main",
    is_favorite: this.is_favorite,
    created_at: this.createdAt,
    updated_at: this.updatedAt,
  };
};

export const Recipe = mongoose.model("Recipe", recipeSchema);
