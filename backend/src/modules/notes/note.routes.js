import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { loadUser } from "../users/user.middleware.js";
import { withFamily } from "../families/family.middleware.js";
import { familyParamsSchema, noteParamsSchema, noteSchema } from "./note.schemas.js";
import * as noteService from "./note.service.js";

const router = Router();

router.use(authenticate, loadUser);

router.get(
  "/:familyId/notes",
  validate({ params: familyParamsSchema }),
  withFamily,
  async (req, res) => {
    res.json({ items: await noteService.listNotes(req.familyId) });
  },
);

router.post(
  "/:familyId/notes",
  validate({ params: familyParamsSchema, body: noteSchema }),
  withFamily,
  async (req, res) => {
    const note = await noteService.createNote(req.familyId, req.body);
    res.status(201).json({ note });
  },
);

router.patch(
  "/:familyId/notes/:noteId",
  validate({ params: noteParamsSchema, body: noteSchema }),
  withFamily,
  async (req, res) => {
    const note = await noteService.updateNote(req.familyId, req.params.noteId, req.body);
    res.json({ note });
  },
);

router.delete(
  "/:familyId/notes/:noteId",
  validate({ params: noteParamsSchema }),
  withFamily,
  async (req, res) => {
    res.json(await noteService.deleteNote(req.familyId, req.params.noteId));
  },
);

export default router;
