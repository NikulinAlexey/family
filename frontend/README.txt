Приложение «Семья»: модульный монолит с общим frontend, API и MongoDB.

АРХИТЕКТУРА
===========
Frontend (frontend/):
  /          -> главная семьи: ближайшие события, срочные дела и идея рецепта
  /tasks     -> семейные задачи, повторы, цепочки и история
  /expenses  -> расходы, категории, бюджеты, расчёт зарплаты и резервные копии
  /dates     -> дни рождения, годовщины и другие ежегодные семейные даты
  /recipes   -> рецепты с поиском, тегами и избранным
  /ui-kit    -> витрина общего UI-кита
  /reciept   -> редирект для совместимости со старыми ссылками

  src/app/       — shell, маршруты, авторизация, единый реестр apps.js
  src/shared/ui/ — общие Button, Modal, ConfirmModal, Header, Icon
  src/shared/api/— единый API-клиент и обработка ошибок
  src/apps/      — независимые подприложения
  src/scss/      — глобальные стили и дизайн-токены

Новое подприложение добавляется записью в src/app/apps.js: id, label, description,
icon и lazy-компонент. Маршрут и пункты навигации создаются из реестра автоматически;
главная «Пульс семьи» подключается отдельным index-маршрутом.

Backend (backend/):
  Express 5 + Mongoose, API /api/v1, JWT, Zod, Pino, Swagger.
  src/modules/<module>/ содержит model, schemas, service и routes раздела.
  routes/index.js — единая точка регистрации backend-модулей.
  middleware/authenticate + family.middleware проверяют JWT и членство в семье.
  Критические операции используют MongoDB-транзакции.
  /health — liveness, /health/ready — проверка соединения с MongoDB.

ЛОКАЛЬНЫЙ ЗАПУСК
================
1. Backend:
   cd backend
   cp .env.example .env
   npm ci
   npm run dev

2. Frontend:
   cd frontend
   npm ci
   npm run dev

Vite проксирует /api и /health на http://127.0.0.1:4000.
Можно задать VITE_API_URL, если API находится на другом адресе.
Для development допустима standalone MongoDB с MONGODB_REQUIRE_TRANSACTIONS=false.
Для production нужна replica set и MONGODB_REQUIRE_TRANSACTIONS=true.

ПРОВЕРКИ
========
  cd backend && npm run lint
  cd backend && npm test
  cd frontend && npm run build

Интеграционные тесты используют TEST_MONGODB_URI или по умолчанию
mongodb://127.0.0.1:27018/family_api_test. Тестовая база очищается.
Для проверки транзакций:
  TEST_MONGODB_URI='mongodb://127.0.0.1:27018/family_api_test?replicaSet=rs0&directConnection=true' \
  TEST_MONGODB_REQUIRE_TRANSACTIONS=true npm test

ДАННЫЕ И АВТОРИЗАЦИЯ
====================
Данные задач, рецептов, семейных дат и расходов хранятся в MongoDB, а не в localStorage.
В localStorage браузера сохраняются только JWT, выбранная семья и состояние сайдбара.
Регистрация создаёт семью. Код приглашения находится в меню пользователя;
по нему другой зарегистрированный пользователь может присоединиться к семье.

ПЕРВОНАЧАЛЬНЫЙ ИМПОРТ РАСХОДОВ
===============================
Резервная копия находится в backend/scripts/data/expenses.seed.json и попадает в Docker-образ.
Импорт сохраняет исходные ID, не удаляет и не перезаписывает существующие записи.
Повторный запуск не создаёт дубликаты.

Локально из каталога backend:
  npm run seed:expenses -- --list
  npm run seed:expenses -- --family-id=ID_СЕМЬИ

Вместо ID можно использовать --family=ТОЧНОЕ_НАЗВАНИЕ. Если в базе одна семья,
параметр можно не указывать. Другой JSON: --file=ПУТЬ_К_ФАЙЛУ.

DOCKER / ОДИН VPS
=================
В корне проекта:
  cp .env.example .env
  # заменить JWT_SECRET на результат: openssl rand -hex 48
  docker compose up -d --build

Frontend будет на http://localhost:8080, MongoDB не публикуется наружу.
Compose запускает single-node MongoDB replica set, backend и Nginx со SPA-fallback.
Данные MongoDB сохраняются в volume mongo-data.

После production-запуска импорт расходов выполняется в том же Compose-проекте:
  docker compose -f compose.yaml -f compose.production.yaml exec backend node scripts/import-expenses.js --list
  docker compose -f compose.yaml -f compose.production.yaml exec backend node scripts/import-expenses.js --family-id=ID_СЕМЬИ

Файл seed уже находится внутри образа backend. Эти же команды выполняются при деплое,
если расходы нужно перенести на новый сервер.

Для публичного сервера дополнительно обязательны:
  - домен и HTTPS через Caddy/Nginx/Certbot или reverse proxy хостинга;
  - CORS_ORIGIN=https://<домен>;
  - firewall: наружу только 80/443 и SSH, порт MongoDB закрыт;
  - резервное копирование MongoDB и проверка восстановления;
  - обновления ОС/образов и ограничение прав SSH.

UI-КИТ И ДИЗАЙН-ТОКЕНЫ
======================
Общие компоненты находятся только в src/shared/ui и показаны на /ui-kit.
Цвета, отступы, радиусы и типографика задаются переменными в
src/scss/blocks/_global.scss. CORE-цвета используются для определения
SEMANTIC-цветов; в блоках применяются семантические переменные.
Брейкпоинты: sm 648px, md 768px, lg 992px, xl 1280px (mobile-first).

GITHUB ACTIONS CI/CD
====================
Вкладка Actions содержит три ручных workflow в обязательном порядке:
  1. checks — сборка frontend, lint и тесты backend с отдельной MongoDB.
  2. build — проверяет зелёный checks и публикует backend/frontend в GHCR
     с тегами latest и полным Git SHA.
  3. deploy — проверяет зелёный build, загружает образы на production,
     обновляет контейнеры и проверяет HTTPS, frontend и WebSocket.

Deploy принимает image_tag=latest или полный SHA для отката. Production
использует compose.images.yaml; MongoDB, .env и тома не перезаписываются.

Секреты репозитория: DEPLOY_HOST, DEPLOY_USER, DEPLOY_SSH_KEY,
DEPLOY_HOST_FINGERPRINT, GHCR_DEPLOY_TOKEN. Environment: production.
