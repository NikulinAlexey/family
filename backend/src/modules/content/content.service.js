import { ContentItem } from "./content.model.js";
import { notFound } from "../../utils/AppError.js";

export async function listContentItems(familyId) {
  const items = await ContentItem.find({ family_id: familyId }).sort({ order: 1, createdAt: 1, _id: 1 });
  return items.map(item => item.toPublicJSON());
}

export async function createContentItem(familyId, payload) {
  const order = await ContentItem.countDocuments({ family_id: familyId, column: payload.column });
  const item = await ContentItem.create({ ...payload, family_id: familyId, order });
  return item.toPublicJSON();
}

export async function updateContentItem(familyId, itemId, payload) {
  const item = await ContentItem.findOne({ _id: itemId, family_id: familyId });
  if (!item) throw notFound("Карточка не найдена", "CONTENT_ITEM_NOT_FOUND");
  if (payload.text !== undefined) item.text = payload.text;
  if (payload.column !== undefined && payload.column !== item.column) {
    item.order = await ContentItem.countDocuments({ family_id: familyId, column: payload.column });
    item.column = payload.column;
  }
  await item.save();
  return item.toPublicJSON();
}

export async function deleteContentItem(familyId, itemId) {
  const item = await ContentItem.findOneAndDelete({ _id: itemId, family_id: familyId });
  if (!item) throw notFound("Карточка не найдена", "CONTENT_ITEM_NOT_FOUND");
  return { id: itemId, deleted: true };
}
