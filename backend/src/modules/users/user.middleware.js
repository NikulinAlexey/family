import { User } from "./user.model.js";
import { unauthorized } from "../../utils/AppError.js";

/**
 * Загрузка пользователя в req.user по идентификатору из токена.
 * Ставится сразу после authenticate.
 */
export async function loadUser(req, _res, next) {
  try {
    const user = await User.findById(req.auth.userId);
    if (!user) {
      next(unauthorized("Пользователь не найден", "USER_NOT_FOUND"));
      return;
    }
    req.user = user.toPublicJSON();
    next();
  } catch (error) {
    next(error);
  }
}
