import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { loadUser } from "../users/user.middleware.js";
import { registerSchema, loginSchema, joinFamilySchema } from "./auth.schemas.js";
import * as authService from "./auth.service.js";

const router = Router();

/**
 * POST /api/v1/auth/register
 * Регистрация пользователя (создаётся его семья).
 */
router.post("/register", validate({ body: registerSchema }), async (req, res) => {
  const result = await authService.register(req.body);
  res.status(201).json(result);
});

/**
 * POST /api/v1/auth/login
 * Вход: возвращает пользователя, семью и access_token.
 */
router.post("/login", validate({ body: loginSchema }), async (req, res) => {
  const result = await authService.login(req.body);
  res.json(result);
});

/**
 * GET /api/v1/auth/me
 * Текущий пользователь по access_token.
 */
router.get("/me", authenticate, loadUser, (req, res) => {
  res.json({ user: req.user });
});

/**
 * POST /api/v1/auth/families/join
 * Присоединение к семье по коду приглашения.
 */
router.post(
  "/families/join",
  authenticate,
  loadUser,
  validate({ body: joinFamilySchema }),
  async (req, res) => {
    const family = await authService.joinFamilyByInviteCode(req.user.id, req.body.invite_code);
    res.status(201).json({ family });
  },
);

export default router;
