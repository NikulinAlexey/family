import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { loadUser } from "../users/user.middleware.js";
import { withFamily } from "../families/family.middleware.js";
import {
  taskParamsSchema,
  familyParamsSchema,
  createTaskSchema,
  updateTaskSchema,
  listTasksQuerySchema,
  historyQuerySchema,
} from "./task.schemas.js";
import * as taskService from "./task.service.js";
import * as historyService from "./taskHistory.service.js";


const router = Router();

// Все маршруты раздела требуют авторизации и членства в семье.
router.use(authenticate, loadUser);

/**
 * GET /api/v1/families/:familyId/tasks
 * Список заданий семьи. ?only_due=true — только доступные (due).
 */
router.get(
  "/:familyId/tasks",
  validate({ params: familyParamsSchema, query: listTasksQuerySchema }),
  withFamily,
  async (req, res) => {
    const items = await taskService.listTasks(req.familyId, { onlyDue: req.query.only_due });
    res.json({ items });
  },
);

/**
 * POST /api/v1/families/:familyId/tasks
 * Создание задания или цепочки заданий.
 */
router.post(
  "/:familyId/tasks",
  validate({ params: familyParamsSchema, body: createTaskSchema }),
  withFamily,
  async (req, res) => {
    const items = await taskService.createTask(req.familyId, req.body);
    res.status(201).json({ items });
  },
);

/**
 * GET /api/v1/families/:familyId/tasks/:taskId
 * Одно задание.
 */
router.get(
  "/:familyId/tasks/:taskId",
  validate({ params: taskParamsSchema }),
  withFamily,
  async (req, res) => {
    const task = await taskService.getTaskById(req.familyId, req.params.taskId);
    res.json({ task });
  },
);

/**
 * PATCH /api/v1/families/:familyId/tasks/:taskId
 * Обновление задания.
 */
router.patch(
  "/:familyId/tasks/:taskId",
  validate({ params: taskParamsSchema, body: updateTaskSchema }),
  withFamily,
  async (req, res) => {
    const task = await taskService.updateTask(req.familyId, req.params.taskId, req.body);
    res.json({ task });
  },
);

/**
 * DELETE /api/v1/families/:familyId/tasks/:taskId
 * Удаление задания (для шага цепочки — всей цепочки).
 */
router.delete(
  "/:familyId/tasks/:taskId",
  validate({ params: taskParamsSchema }),
  withFamily,
  async (req, res) => {
    const result = await taskService.deleteTask(req.familyId, req.params.taskId);
    res.json(result);
  },
);

/**
 * POST /api/v1/families/:familyId/tasks/:taskId/complete
 * Выполнение задания. Правила — как на фронтенде (TaskBoard.handleCompleteTask).
 * Ответ содержит обновлённое задание и запись истории.
 */
router.post(
  "/:familyId/tasks/:taskId/complete",
  validate({ params: taskParamsSchema }),
  withFamily,
  async (req, res) => {
    const result = await taskService.completeTask(req.familyId, req.params.taskId);
    res.json(result);
  },
);

/**
 * GET /api/v1/families/:familyId/tasks-history
 * История выполненных заданий (новые сверху).
 */
router.get(
  "/:familyId/tasks-history",
  validate({ params: familyParamsSchema, query: historyQuerySchema }),
  withFamily,
  async (req, res) => {
    const result = await historyService.listHistory(req.familyId, {
      limit: req.query.limit,
      skip: req.query.skip,
    });
    res.json(result);
  },
);

/**
 * DELETE /api/v1/families/:familyId/tasks-history
 * Очистка истории выполненных заданий семьи.
 */
router.delete(
  "/:familyId/tasks-history",
  validate({ params: familyParamsSchema }),
  withFamily,
  async (req, res) => {
    const result = await historyService.clearHistory(req.familyId);
    res.json(result);
  },
);

export default router;
