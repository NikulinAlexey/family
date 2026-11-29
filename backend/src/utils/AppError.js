/**
 * Доменные ошибки приложения.
 * Слой сервисов бросает эти ошибки, а централизованный errorHandler
 * превращает их в единый формат ответа API.
 */
export class AppError extends Error {
  /**
   * @param {number} statusCode HTTP-статус
   * @param {string} code машиночитаемый код (например "TASK_NOT_FOUND")
   * @param {string} message человекочитаемое сообщение
   * @param {object} [details] дополнительные детали
   */
  constructor(statusCode, code, message, details = undefined) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export const badRequest = (message, code = "BAD_REQUEST", details) =>
  new AppError(400, code, message, details);

export const unauthorized = (message = "Требуется авторизация", code = "UNAUTHORIZED") =>
  new AppError(401, code, message);

export const forbidden = (message = "Недостаточно прав", code = "FORBIDDEN") =>
  new AppError(403, code, message);

export const notFound = (message = "Ресурс не найден", code = "NOT_FOUND") =>
  new AppError(404, code, message);

export const conflict = (message, code = "CONFLICT", details) =>
  new AppError(409, code, message, details);

export const unprocessable = (message, code = "VALIDATION_ERROR", details) =>
  new AppError(422, code, message, details);
