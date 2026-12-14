import { OverspendEntry } from "./overspend.model.js";
import { notFound } from "../../utils/AppError.js";

export async function listOverspendEntries(familyId) {
  const entries = await OverspendEntry.find({ family_id: familyId }).sort({ createdAt: -1, _id: -1 });
  return entries.map(entry => entry.toPublicJSON());
}

export async function createOverspendEntry(familyId, payload) {
  const entry = await OverspendEntry.create({ ...payload, family_id: familyId });
  return entry.toPublicJSON();
}

export async function updateOverspendEntry(familyId, entryId, payload) {
  const entry = await OverspendEntry.findOne({ _id: entryId, family_id: familyId });
  if (!entry) throw notFound("Запись не найдена", "OVERSPEND_NOT_FOUND");
  entry.set(payload);
  await entry.save();
  return entry.toPublicJSON();
}

export async function deleteOverspendEntry(familyId, entryId) {
  const entry = await OverspendEntry.findOneAndDelete({ _id: entryId, family_id: familyId });
  if (!entry) throw notFound("Запись не найдена", "OVERSPEND_NOT_FOUND");
  return { id: entryId, deleted: true };
}
