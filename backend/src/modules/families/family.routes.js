import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { loadUser } from "../users/user.middleware.js";
import { withFamily } from "./family.middleware.js";
import { familyParamsSchema, createFamilySchema } from "./family.schemas.js";
import * as familyService from "./family.service.js";

const router = Router();
router.use(authenticate, loadUser);

router.get("/", async (req, res) => {
  const families = await familyService.listFamilies(req.user.id);
  res.json({ items: families.map(family => family.toPublicJSON()) });
});

router.post("/", validate({ body: createFamilySchema }), async (req, res) => {
  const family = await familyService.createFamily({ name: req.body.name, ownerId: req.user.id });
  res.status(201).json({ family: family.toPublicJSON() });
});

router.get("/:familyId", validate({ params: familyParamsSchema }), withFamily, (req, res) => {
  res.json({ family: req.family.toPublicJSON() });
});

router.patch(
  "/:familyId",
  validate({ params: familyParamsSchema, body: createFamilySchema }),
  withFamily,
  async (req, res) => {
    const family = await familyService.renameFamily(req.family, req.familyRole, req.body.name);
    res.json({ family });
  },
);

router.get("/:familyId/members", validate({ params: familyParamsSchema }), withFamily, async (req, res) => {
  const items = await familyService.listMembers(req.family);
  res.json({ items });
});

export default router;
