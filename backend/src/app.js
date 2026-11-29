import express from "express";
import crypto from "node:crypto";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import rateLimit from "express-rate-limit";
import pinoHttp from "pino-http";
import { env, corsOrigins, isTest } from "./config/env.js";
import { logger } from "./config/logger.js";
import { isDatabaseReady, mongoose } from "./config/db.js";
import apiRoutes from "./routes/index.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFoundHandler } from "./middleware/notFound.js";
import { forbidden } from "./utils/AppError.js";
import { swaggerRouter } from "./docs/swagger.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(
    helmet({
      contentSecurityPolicy: env.SWAGGER_ENABLED ? false : undefined,
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || corsOrigins.includes("*") || corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(forbidden("Источник запроса запрещён политикой CORS", "CORS_FORBIDDEN"));
      },
      credentials: true,
      methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false, limit: "1mb" }));
  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const requestId = req.headers["x-request-id"] ?? crypto.randomUUID();
        res.setHeader("X-Request-Id", String(requestId));
        return String(requestId);
      },
      customLogLevel: (_req, res, error) => {
        if (error || res.statusCode >= 500) return "error";
        if (res.statusCode >= 400) return "warn";
        return "info";
      },
      autoLogging: { ignore: req => req.url.startsWith("/health") || req.url === "/api/v1/health" },
    }),
  );

  const globalLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: () => isTest,
    message: { error: { code: "RATE_LIMITED", message: "Слишком много запросов, попробуйте позже" } },
  });
  app.use("/api", globalLimiter);

  const authLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.AUTH_RATE_LIMIT_MAX,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: () => isTest,
    message: {
      error: { code: "AUTH_RATE_LIMITED", message: "Слишком много попыток входа, попробуйте позже" },
    },
  });
  app.use("/api/v1/auth/login", authLimiter);
  app.use("/api/v1/auth/register", authLimiter);

  const liveness = (_req, res) => {
    res.json({ status: "ok", uptime: process.uptime(), timestamp: new Date().toISOString() });
  };
  app.get("/health", liveness);
  app.get("/api/v1/health", liveness);
  app.get("/health/ready", async (_req, res, next) => {
    try {
      if (!isDatabaseReady()) {
        res.status(503).json({ status: "unavailable", database: "disconnected" });
        return;
      }
      await mongoose.connection.db.admin().ping();
      res.json({ status: "ok", database: "connected" });
    } catch (error) {
      next(error);
    }
  });

  if (env.SWAGGER_ENABLED) {
    app.use("/docs", swaggerRouter);
    app.get("/api/v1/openapi.json", (_req, res) => res.json(swaggerRouter.getSpec()));
  }

  app.use("/api/v1", apiRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
