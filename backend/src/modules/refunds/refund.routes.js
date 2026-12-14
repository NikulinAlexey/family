import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { loadUser } from "../users/user.middleware.js";
import { withFamily } from "../families/family.middleware.js";
import { familyParamsSchema, refundParamsSchema, updateRefundStatusSchema } from "./refund.schemas.js";
import * as refundService from "./refund.service.js";

const router = Router();

router.use(authenticate, loadUser);

router.get(
  "/:familyId/refunds",
  validate({ params: familyParamsSchema }),
  withFamily,
  async (req, res) => {
    res.json({ items: await refundService.listCompletedRefundDates(req.familyId) });
  },
);

router.put(
  "/:familyId/refunds/:date",
  validate({ params: refundParamsSchema, body: updateRefundStatusSchema }),
  withFamily,
  async (req, res) => {
    res.json(await refundService.setRefundCompleted(req.familyId, req.params.date, req.body.completed));
  },
);

export default router;
