import { createServer } from "node:http";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { connectDatabase, disconnectDatabase } from "./config/db.js";
import { setupRealtime } from "./config/realtime.js";
import { ensureExpenseIndexes } from "./modules/expenses/expense.service.js";

async function start() {
  await connectDatabase();
  await ensureExpenseIndexes();
  const server = createServer(createApp());
  const closeRealtime = setupRealtime(server);
  server.listen(env.PORT, env.HOST, () => {
    logger.info(
      { port: env.PORT, host: env.HOST, env: env.NODE_ENV },
      `Сервер слушает http://${env.HOST}:${env.PORT}`,
    );
  });

  server.requestTimeout = 30_000;
  server.headersTimeout = 15_000;
  server.keepAliveTimeout = 5_000;

  let shuttingDown = false;
  const shutdown = (signal, exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal, exitCode }, "Завершение работы приложения");
    closeRealtime();

    const forceExit = setTimeout(() => {
      logger.error("Таймаут завершения, принудительный выход");
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    server.close(async error => {
      clearTimeout(forceExit);
      try {
        await disconnectDatabase();
        logger.info("Соединение с MongoDB закрыто");
        process.exit(error ? 1 : exitCode);
      } catch (databaseError) {
        logger.fatal({ err: databaseError }, "Ошибка закрытия MongoDB");
        process.exit(1);
      }
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("unhandledRejection", reason => {
    logger.fatal({ err: reason }, "Необработанный rejection промиса");
    shutdown("unhandledRejection", 1);
  });
  process.on("uncaughtException", error => {
    logger.fatal({ err: error }, "Необработанное исключение");
    shutdown("uncaughtException", 1);
  });
}

start().catch(error => {
  logger.fatal({ err: error }, "Не удалось запустить приложение");
  process.exit(1);
});
