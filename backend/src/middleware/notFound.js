import { AppError } from "../utils/AppError.js";

/**
 * Обработчик 404 для неизвестных маршрутов.
 */
export function notFoundHandler(req, _res, next) {
  next(
    new AppError(
      404,
      "ROUTE_NOT_FOUND",
      `Маршрут ${req.method} ${req.originalUrl} не найден`,
    ),
  );
}
