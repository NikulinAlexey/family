import mongoose from "mongoose";

const catalogItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
  },
  { _id: false },
);

const catalogCategorySchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    items: { type: [catalogItemSchema], default: [] },
  },
  { _id: false },
);

const shoppingCatalogSchema = new mongoose.Schema(
  {
    family_id: { type: mongoose.Schema.Types.ObjectId, ref: "Family", required: true, unique: true },
    categories: { type: [catalogCategorySchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

const shoppingListItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    checked: { type: Boolean, default: false },
  },
  { _id: false },
);

const shoppingListSchema = new mongoose.Schema(
  {
    family_id: { type: mongoose.Schema.Types.ObjectId, ref: "Family", required: true, unique: true },
    items: { type: [shoppingListItemSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

shoppingCatalogSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    categories: this.categories.map(category => ({
      id: category.id,
      name: category.name,
      items: category.items.map(item => ({ id: item.id, name: item.name })),
    })),
  };
};

shoppingListSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    items: this.items.map(item => ({
      id: item.id,
      name: item.name,
      category: item.category,
      checked: item.checked,
    })),
  };
};

export const ShoppingCatalog = mongoose.model("ShoppingCatalog", shoppingCatalogSchema);
export const ShoppingList = mongoose.model("ShoppingList", shoppingListSchema);
