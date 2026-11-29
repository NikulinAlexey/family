import { Family } from "./family.model.js";
import { forbidden, notFound } from "../../utils/AppError.js";
import { mongoose } from "../../config/db.js";

/**
 * Определение идентификатора семьи из запроса.
 * Порядок: параметр маршрута :familyId → query ?family_id= → заголовок X-Family-Id.
 */
function resolveFamilyId(req) {
  const raw =
    req.params?.familyId ?? req.query?.family_id ?? req.headers["x-family-id"];
  return raw ? String(raw) : null;
}

/**
 * Middleware: проверяет, что пользователь состоит в указанной семье,
 * и кладёт семью и роль в req.family / req.familyRole.
 *
 * Это единая точка контроля доступа к данным семьи — все маршруты
 * разделов (задачи, рецепты) используют её.
 */
export async function withFamily(req, _res, next) {
  try {
    const familyId = resolveFamilyId(req);
    if (!familyId) {
      next(notFound("Не указан идентификатор семьи", "FAMILY_ID_REQUIRED"));
      return;
    }

    if (!mongoose.isValidObjectId(familyId)) {
      next(notFound("Семья не найдена", "FAMILY_NOT_FOUND"));
      return;
    }

    const family = await Family.findById(familyId);
    if (!family) {
      next(notFound("Семья не найдена", "FAMILY_NOT_FOUND"));
      return;
    }

    const membership = family.members.find(member => member.user_id.equals(req.user.id));
    if (!membership) {
      next(forbidden("Вы не состоите в этой семье", "NOT_A_FAMILY_MEMBER"));
      return;
    }

    req.family = family;
    req.familyId = family._id.toString();
    req.familyRole = membership.role;
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Middleware: пускает только владельца семьи.
 * Используется для операций, меняющих семью целиком (удаление, смена ролей).
 */
export function requireFamilyOwner(req, _res, next) {
  if (req.familyRole !== "owner") {
    next(forbidden("Операция доступна только владельцу семьи", "OWNER_ONLY"));
    return;
  }
  next();
}
