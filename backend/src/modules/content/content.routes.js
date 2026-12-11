import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { loadUser } from "../users/user.middleware.js";
import { withFamily } from "../families/family.middleware.js";
import {
  contentParamsSchema,
  createContentItemSchema,
  familyParamsSchema,
  updateContentItemSchema,
} from "./content.schemas.js";
import * as contentService from "./content.service.js";

const router = Router();

router.use(authenticate, loadUser);

router.get(
  "/:familyId/content",
  validate({ params: familyParamsSchema }),
  withFamily,
  async (req, res) => {
    res.json({ items: await contentService.listContentItems(req.familyId) });
  },
);

router.post(
  "/:familyId/content",
  validate({ params: familyParamsSchema, body: createContentItemSchema }),
  withFamily,
  async (req, res) => {
    const item = await contentService.createContentItem(req.familyId, req.body);
    res.status(201).json({ item });
  },
);

router.patch(
  "/:familyId/content/:itemId",
  validate({ params: contentParamsSchema, body: updateContentItemSchema }),
  withFamily,
  async (req, res) => {
    const item = await contentService.updateContentItem(req.familyId, req.params.itemId, req.body);
    res.json({ item });
  },
);

router.delete(
  "/:familyId/content/:itemId",
  validate({ params: contentParamsSchema }),
  withFamily,
  async (req, res) => {
    res.json(await contentService.deleteContentItem(req.familyId, req.params.itemId));
  },
);

export default router;
