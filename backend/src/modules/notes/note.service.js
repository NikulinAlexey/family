import { Note } from "./note.model.js";
import { notFound } from "../../utils/AppError.js";

export async function listNotes(familyId) {
  const notes = await Note.find({ family_id: familyId }).sort({ createdAt: -1, _id: -1 });
  return notes.map(note => note.toPublicJSON());
}

export async function createNote(familyId, payload) {
  const note = await Note.create({ ...payload, family_id: familyId });
  return note.toPublicJSON();
}

export async function updateNote(familyId, noteId, payload) {
  const note = await Note.findOneAndUpdate(
    { _id: noteId, family_id: familyId },
    { $set: payload },
    { returnDocument: "after", runValidators: true },
  );
  if (!note) throw notFound("Заметка не найдена", "NOTE_NOT_FOUND");
  return note.toPublicJSON();
}

export async function deleteNote(familyId, noteId) {
  const note = await Note.findOneAndDelete({ _id: noteId, family_id: familyId });
  if (!note) throw notFound("Заметка не найдена", "NOTE_NOT_FOUND");
  return { id: noteId, deleted: true };
}
