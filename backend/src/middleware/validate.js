import { ZodError } from "zod";
import { unprocessable } from "../utils/AppError.js";

/**
 * Безопасное присваивание значения свойству запроса.
 *
 * В Express 5 `req.query` определён как геттер без сеттера
 * (см. node_modules/express/lib/request.js), поэтому обычное присваивание
 * `req.query = ...` в ESM-строгом режиме выбрасывает TypeError.
 * Перекрываем свойство собственным дескриптором.
 *
 * @param {import("express").Request} req
 * @param {"body"|"params"|"query"} key
 * @param {unknown} value
 */
function assign(req, key, value) {
  Object.defineProperty(req, key, {
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  });
}

/**
 * Middleware для валидации входных данных по схемам Zod.
 *
 * @param {object} schemas объект вида { body, params, query }
 *   — ключи соответствуют источникам запроса, значения — Zod-схемы.
 *   Валидированные значения записываются обратно в req.body / req.params / req.query.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    try {
      if (schemas.body) assign(req, "body", schemas.body.parse(req.body ?? {}));
      if (schemas.params) assign(req, "params", schemas.params.parse(req.params ?? {}));
      if (schemas.query) assign(req, "query", schemas.query.parse(req.query ?? {}));
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.issues.map(issue => ({
          path: issue.path.join("."),
          message: issue.message,
        }));
        next(
          unprocessable(
            "Некорректные данные запроса",
            "VALIDATION_ERROR",
            details,
          ),
        );
        return;
      }
      next(error);
    }
  };
}
