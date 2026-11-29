import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { loadUser } from "../users/user.middleware.js";
import { withFamily } from "../families/family.middleware.js";
import { publishFamily } from "../../config/realtime.js";
import {
  expenseParamsSchema,
  familyParamsSchema,
  createExpenseSchema,
  createExpensesBatchSchema,
  updateExpenseSchema,
  importExpensesSchema,
  listExpensesQuerySchema,
  updateBudgetsSchema,
} from "./expense.schemas.js";
import * as expenseService from "./expense.service.js";

const router = Router();

router.use(authenticate, loadUser);

router.get(
  "/:familyId/expenses",
  validate({ params: familyParamsSchema, query: listExpensesQuerySchema }),
  withFamily,
  async (req, res) => {
    res.json(await expenseService.listExpenses(req.familyId, {
      month: req.query.month,
      category: req.query.category,
      search: req.query.search,
      limit: req.query.limit,
      skip: req.query.skip,
    }));
  },
);

router.post(
  "/:familyId/expenses",
  validate({ params: familyParamsSchema, body: createExpenseSchema }),
  withFamily,
  async (req, res) => {
    const expense = await expenseService.createExpense(req.familyId, req.user.id, req.body);
    publishFamily(req.familyId);
    res.status(201).json({ expense });
  },
);

router.post(
  "/:familyId/expenses/batch",
  validate({ params: familyParamsSchema, body: createExpensesBatchSchema }),
  withFamily,
  async (req, res) => {
    const items = await expenseService.createExpensesBatch(req.familyId, req.user.id, req.body.expenses);
    publishFamily(req.familyId);
    res.status(201).json({ items });
  },
);

router.post(
  "/:familyId/expenses/import",
  validate({ params: familyParamsSchema, body: importExpensesSchema }),
  withFamily,
  async (req, res) => {
    const result = await expenseService.importExpenses(req.familyId, req.body.expenses);
    publishFamily(req.familyId);
    res.json(result);
  },
);

router.get(
  "/:familyId/expenses-budgets",
  validate({ params: familyParamsSchema }),
  withFamily,
  async (req, res) => {
    res.json({ items: await expenseService.listBudgets(req.familyId) });
  },
);

router.put(
  "/:familyId/expenses-budgets",
  validate({ params: familyParamsSchema, body: updateBudgetsSchema }),
  withFamily,
  async (req, res) => {
    const items = await expenseService.updateBudgets(req.familyId, req.body.budgets);
    publishFamily(req.familyId);
    res.json({ items });
  },
);

router.patch(
  "/:familyId/expenses/:expenseId",
  validate({ params: expenseParamsSchema, body: updateExpenseSchema }),
  withFamily,
  async (req, res) => {
    const expense = await expenseService.updateExpense(req.familyId, req.params.expenseId, req.body);
    publishFamily(req.familyId);
    res.json({ expense });
  },
);

router.delete(
  "/:familyId/expenses/:expenseId",
  validate({ params: expenseParamsSchema }),
  withFamily,
  async (req, res) => {
    const result = await expenseService.deleteExpense(req.familyId, req.params.expenseId);
    publishFamily(req.familyId);
    res.json(result);
  },
);

export default router;
