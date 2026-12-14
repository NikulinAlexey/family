import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { loadUser } from "../users/user.middleware.js";
import { withFamily } from "../families/family.middleware.js";
import {
  createOverspendSchema,
  familyParamsSchema,
  overspendParamsSchema,
  updateOverspendSchema,
} from "./overspend.schemas.js";
import * as overspendService from "./overspend.service.js";

const router = Router();

router.use(authenticate, loadUser);

router.get(
  "/:familyId/overspending",
  validate({ params: familyParamsSchema }),
  withFamily,
  async (req, res) => {
    res.json({ items: await overspendService.listOverspendEntries(req.familyId) });
  },
);

router.post(
  "/:familyId/overspending",
  validate({ params: familyParamsSchema, body: createOverspendSchema }),
  withFamily,
  async (req, res) => {
    const entry = await overspendService.createOverspendEntry(req.familyId, req.body);
    res.status(201).json({ entry });
  },
);

router.patch(
  "/:familyId/overspending/:entryId",
  validate({ params: overspendParamsSchema, body: updateOverspendSchema }),
  withFamily,
  async (req, res) => {
    const entry = await overspendService.updateOverspendEntry(req.familyId, req.params.entryId, req.body);
    res.json({ entry });
  },
);

router.delete(
  "/:familyId/overspending/:entryId",
  validate({ params: overspendParamsSchema }),
  withFamily,
  async (req, res) => {
    res.json(await overspendService.deleteOverspendEntry(req.familyId, req.params.entryId));
  },
);

export default router;
