import { randomUUID } from "node:crypto";
import { ShoppingCatalog, ShoppingList } from "./shopping.model.js";
import { DEFAULT_CATEGORIES } from "./shopping.defaults.js";

function createDefaultCategories() {
  return DEFAULT_CATEGORIES.map(category => ({
    id: randomUUID(),
    name: category.name,
    items: category.items.map(name => ({ id: randomUUID(), name })),
  }));
}

export async function getCatalog(familyId) {
  let catalog = await ShoppingCatalog.findOne({ family_id: familyId });
  if (!catalog) {
    catalog = await ShoppingCatalog.create({ family_id: familyId, categories: createDefaultCategories() });
  }
  return catalog.toPublicJSON();
}

export async function updateCatalog(familyId, payload) {
  const catalog = await ShoppingCatalog.findOneAndUpdate(
    { family_id: familyId },
    { $set: payload, $setOnInsert: { family_id: familyId } },
    { returnDocument: "after", upsert: true, runValidators: true },
  );
  return catalog.toPublicJSON();
}

export async function getShoppingList(familyId) {
  const list = await ShoppingList.findOne({ family_id: familyId });
  return list ? list.toPublicJSON() : { items: [] };
}

export async function updateShoppingList(familyId, payload) {
  const list = await ShoppingList.findOneAndUpdate(
    { family_id: familyId },
    { $set: payload, $setOnInsert: { family_id: familyId } },
    { returnDocument: "after", upsert: true, runValidators: true },
  );
  return list.toPublicJSON();
}

export async function clearShoppingList(familyId) {
  await ShoppingList.findOneAndUpdate(
    { family_id: familyId },
    { $set: { items: [] }, $setOnInsert: { family_id: familyId } },
    { upsert: true },
  );
  return { items: [] };
}
