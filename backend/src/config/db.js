import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "./logger.js";
import { configureTransactions } from "./transactions.js";

export async function connectDatabase() {
  mongoose.set("strictQuery", true);

  mongoose.connection.on("connected", () => logger.info("MongoDB: подключение установлено"));
  mongoose.connection.on("disconnected", () => logger.warn("MongoDB: соединение потеряно"));
  mongoose.connection.on("error", error => logger.error({ err: error }, "MongoDB: ошибка соединения"));

  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10_000,
    maxPoolSize: 20,
  });
  await configureTransactions();

  return mongoose.connection;
}

export async function disconnectDatabase() {
  await mongoose.connection.close();
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}

export { mongoose };
