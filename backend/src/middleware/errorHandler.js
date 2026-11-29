import { ZodError } from "zod";
import mongoose from "mongoose";
import { logger } from "../config/logger.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

/**
 * Централизованная обработка ошибок.
 * Любая ошибка, дошедшая сюда, превращается в единый JSON-ответ:
 *   { error: { code, message, details? } }
 */
export function errorHandler(error, req, res, _next) {
  let statusCode = 500;
  let code = "INTERNAL_ERROR";
  let message = "Внутренняя ошибка сервера";
  let details;

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    code = error.code;
    message = error.message;
    details = error.details;
  } else if (error instanceof ZodError) {
    statusCode = 422;
    code = "VALIDATION_ERROR";
    message = "Некорректные данные запроса";
    details = error.issues.map(issue => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
  } else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 422;
    code = "VALIDATION_ERROR";
    message = "Некорректные данные запроса";
    details = Object.values(error.errors).map(item => ({
      path: item.path,
      message: item.message,
    }));
  } else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    code = "INVALID_ID";
    message = `Некорректный идентификатор: ${error.value}`;
  } else if (error?.code === 11000) {
    statusCode = 409;
    code = "DUPLICATE";
    message = "Запись с такими данными уже существует";
    details = Object.keys(error.keyPattern ?? {}).map(field => ({ path: field }));
  } else if (error?.type === "entity.parse.failed") {
    statusCode = 400;
    code = "INVALID_JSON";
    message = "Тело запроса не является корректным JSON";
  } else if (error?.type === "entity.too.large") {
    statusCode = 413;
    code = "PAYLOAD_TOO_LARGE";
    message = "Размер тела запроса превышает допустимый";
  }

  if (statusCode >= 500) {
    logger.error(
      { err: error, method: req.method, path: req.originalUrl, requestId: req.id },
      "Необработанная ошибка",
    );
  } else {
    logger.warn(
      { code, statusCode, method: req.method, path: req.originalUrl, requestId: req.id },
      message,
    );
  }

  const body = { error: { code, message } };
  if (details) body.error.details = details;
  if (statusCode >= 500 && env.NODE_ENV !== "production") body.error.stack = error.stack;

  res.status(statusCode).json(body);
}
