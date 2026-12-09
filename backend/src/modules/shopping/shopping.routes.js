import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { loadUser } from "../users/user.middleware.js";
import { withFamily } from "../families/family.middleware.js";
import { catalogSchema, familyParamsSchema, shoppingListSchema } from "./shopping.schemas.js";
import * as shoppingService from "./shopping.service.js";

const router = Router();

router.use(authenticate, loadUser);

router.get(
  "/:familyId/shopping/catalog",
  validate({ params: familyParamsSchema }),
  withFamily,
  async (req, res) => {
    res.json(await shoppingService.getCatalog(req.familyId));
  },
);

router.put(
  "/:familyId/shopping/catalog",
  validate({ params: familyParamsSchema, body: catalogSchema }),
  withFamily,
  async (req, res) => {
    res.json(await shoppingService.updateCatalog(req.familyId, req.body));
  },
);

router.get(
  "/:familyId/shopping/list",
  validate({ params: familyParamsSchema }),
  withFamily,
  async (req, res) => {
    res.json(await shoppingService.getShoppingList(req.familyId));
  },
);

router.put(
  "/:familyId/shopping/list",
  validate({ params: familyParamsSchema, body: shoppingListSchema }),
  withFamily,
  async (req, res) => {
    res.json(await shoppingService.updateShoppingList(req.familyId, req.body));
  },
);

router.delete(
  "/:familyId/shopping/list",
  validate({ params: familyParamsSchema }),
  withFamily,
  async (req, res) => {
    res.json(await shoppingService.clearShoppingList(req.familyId));
  },
);

export default router;
