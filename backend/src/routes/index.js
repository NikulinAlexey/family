import { Router } from "express";
import authRoutes from "../modules/auth/auth.routes.js";
import familyRoutes from "../modules/families/family.routes.js";
import taskRoutes from "../modules/tasks/task.routes.js";
import recipeRoutes from "../modules/recipes/recipe.routes.js";
import eventRoutes from "../modules/events/event.routes.js";
import expenseRoutes from "../modules/expenses/expense.routes.js";
import noteRoutes from "../modules/notes/note.routes.js";
import shoppingRoutes from "../modules/shopping/shopping.routes.js";
import contentRoutes from "../modules/content/content.routes.js";
import refundRoutes from "../modules/refunds/refund.routes.js";
import overspendRoutes from "../modules/overspending/overspend.routes.js";
import salaryAllocationRoutes from "../modules/salary-allocations/salary-allocation.routes.js";

const router = Router();

/**
 * Единая точка монтирования модулей.
 * Чтобы добавить новый раздел, достаточно создать модуль с роутами
 * и подключить его здесь — структура API остаётся предсказуемой.
 */
router.use("/auth", authRoutes);
router.use("/families", familyRoutes);
router.use("/families", taskRoutes);
router.use("/families", recipeRoutes);
router.use("/families", eventRoutes);
router.use("/families", expenseRoutes);
router.use("/families", noteRoutes);
router.use("/families", shoppingRoutes);
router.use("/families", contentRoutes);
router.use("/families", refundRoutes);
router.use("/families", overspendRoutes);
router.use("/families", salaryAllocationRoutes);

export default router;
