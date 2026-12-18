import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { loadUser } from "../users/user.middleware.js";
import { withFamily } from "../families/family.middleware.js";
import { createSalaryAllocationsSchema, familyParamsSchema } from "./salary-allocation.schemas.js";
import * as salaryAllocationService from "./salary-allocation.service.js";

const router = Router();

router.use(authenticate, loadUser);

router.get(
  "/:familyId/salary-allocations",
  validate({ params: familyParamsSchema }),
  withFamily,
  async (req, res) => {
    res.json({ items: await salaryAllocationService.listSalaryAllocations(req.familyId) });
  },
);

router.post(
  "/:familyId/salary-allocations",
  validate({ params: familyParamsSchema, body: createSalaryAllocationsSchema }),
  withFamily,
  async (req, res) => {
    const items = await salaryAllocationService.createSalaryAllocations(req.familyId, req.body);
    res.status(201).json({ items });
  },
);

export default router;
