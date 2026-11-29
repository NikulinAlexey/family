import "dotenv/config";
import { z } from "zod";

const booleanSchema = z.enum(["true", "false"]).transform(value => value === "true");

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    HOST: z.string().default("0.0.0.0"),
    MONGODB_URI: z.string().min(1, "MONGODB_URI обязателен"),
    MONGODB_REQUIRE_TRANSACTIONS: booleanSchema.default("false"),
    JWT_SECRET: z.string().min(32, "JWT_SECRET должен быть не короче 32 символов"),
    JWT_EXPIRES_IN: z.string().default("12h"),
    BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
    CORS_ORIGIN: z.string().default("http://localhost:5173"),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
    LOG_PRETTY: booleanSchema.default("true"),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
    SWAGGER_ENABLED: booleanSchema.default("true"),
  })
  .superRefine((config, context) => {
    if (config.NODE_ENV !== "production") return;
    if (config.CORS_ORIGIN.split(",").map(origin => origin.trim()).includes("*")) {
      context.addIssue({
        code: "custom",
        path: ["CORS_ORIGIN"],
        message: "CORS_ORIGIN=* запрещён в production",
      });
    }
    if (config.LOG_PRETTY) {
      context.addIssue({
        code: "custom",
        path: ["LOG_PRETTY"],
        message: "В production LOG_PRETTY должен быть false",
      });
    }
    if (!config.MONGODB_REQUIRE_TRANSACTIONS) {
      context.addIssue({
        code: "custom",
        path: ["MONGODB_REQUIRE_TRANSACTIONS"],
        message: "В production требуется MONGODB_REQUIRE_TRANSACTIONS=true",
      });
    }
    if (config.JWT_SECRET.startsWith("change-me-")) {
      context.addIssue({
        code: "custom",
        path: ["JWT_SECRET"],
        message: "Замените начальный JWT_SECRET на случайный секрет",
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map(issue => `  • ${issue.path.join(".") || "(корень)"}: ${issue.message}`)
    .join("\n");
  console.error(`\n[config] Некорректная конфигурация окружения:\n${details}\n`);
  process.exit(1);
}

export const env = Object.freeze(parsed.data);
export const isProd = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";
export const corsOrigins = env.CORS_ORIGIN.split(",").map(origin => origin.trim()).filter(Boolean);
