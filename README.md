<div align="center">

# 📻 Frequency 441 · Частота 441

**Твоя частота настроения — независимое онлайн-радио как pet-проект уровня продакшена.**

Сайт с живым эфиром · Telegram-бот с FSM-сценариями · музыкальный гороскоп от gpt-4o-mini
· Icecast/Liquidsoap · SQLite (node:sqlite, WAL) · S3/CDN · Docker Compose · GitHub Actions

[Node.js 22+](https://nodejs.org) · [grammY](https://grammy.dev) · [Fastify](https://fastify.dev) · [OpenAI gpt-4o-mini](https://platform.openai.com) · [Icecast](https://icecast.org)

</div>

---

## Что это

Полноценная платформа интернет-радиостанции: игрок эфира, архив передач с аудио, галерея,
ежедневный **музыкальный гороскоп**, который генерирует нейросеть и рассылает бот,
заказы песен, голосовые слушателей и админка прямо в Telegram.

| Часть | Технологии |
|---|---|
| Сайт | Fastify 5 (SSR, EJS), двуязычный RU/EN, свой плеер, тикер заказов |
| Бот | grammY, long polling, inline-меню, FSM-сценарии, whitelist админов |
| ИИ | OpenAI API `gpt-4o-mini` → строгий JSON (zod-валидация); совместим с любым OpenAI-совместимым провайдером (`OPENAI_BASE_URL` — OpenRouter, Groq и др.); мок-режим без ключа |
| Данные | SQLite встроенный в Node (`node:sqlite`), режим WAL, без нативных зависимостей |
| Медиа | AWS SDK S3 (`@aws-sdk/client-s3`) → S3 Beget Cloud + CDN, локальный фолбэк |
| Радио | Icecast2 + Liquidsoap (дейпартинг по времени суток), mp3 128 kbps / 44.1 kHz |
| Логи | pino + pino-pretty |
| Инфра | Docker + Docker Compose (бот в отдельном профиле `bot`, общий том с сайтом и радио) |
| CI/CD | GitHub Actions: тесты на каждый push, автодеплой по push в `master` |

## Архитектура

```
                ┌──────────────────────────────────────────────┐
                │                Docker Compose                │
                │                                              │
 listeners ───► │  site (Fastify) ──────── /data (SQLite, WAL) │◄─── bot (grammY) ──► Telegram
                │     │  ▲                        ▲            │         │  │
                │     │  └── /api/now ── radio (Icecast + Liquidsoap)│    │  └── S3: фото/аудио/голосовые
                │     └── stream.mp3 /stream                     │         │
                │                                              │
                │  S3 Beget Cloud + CDN ← uploads (audio, photo)│
                └──────────────────────────────────────────────┘
```

- Сайт и бот живут на **общем SQLite-томе** (WAL позволяет параллельное чтение/запись).
- `radio` — Icecast + Liquidsoap в общем профиле: Liquidsoap читает плейлисты с тома
  и стримит в Icecast, сайт тянет «сейчас в эфире» из `status-json.xsl`.
- Без S3-ключей и без OpenAI-ключа весь стек работает в **демо-режиме**:
  мок-гороскоп, локальные файлы вместо S3, симулятор эфира с сгенерированным аудио.

## Быстрый старт (локально)

```bash
git clone https://github.com/DippyDingo/fictional-system.git
cd fictional-system

cp .env.example .env      # можно оставить пустым — включится демо-режим
npm install
npm run gen:audio         # сгенерировать демо-аудио (WAV, чистый Node)
npm run seed              # передачи, выпуски, галерея, гороскоп на сегодня
npm run dev               # сайт: http://localhost:3000
```

Открыть в браузере: `http://localhost:3000` — эфир, гороскоп, расписание, архив, галерея.

### Бот локально

```bash
# в .env: BOT_TOKEN=... (от @BotFather), TELEGRAM_ADMIN_IDS=твой_id
npm run start:bot
```

Команды бота: `/start` — меню, `/subscribe` — гороскоп по утрам, `/lang` — RU/EN,
`/admin` — админка (заявки, рассылка, статистика). Аудио от админа становится выпуском,
фото — публикацией в галерее, голосовые слушателей летят в S3.

### Проверка бота без токена

Симулятор прогоняет настоящий диалог (FSM, админка, записи в SQLite) через
grammY `handleUpdate()` с подменёнными API-вызовами — сеть не нужна:

```bash
DB_PATH=./data/bot-demo.db npm run seed
DB_PATH=./data/bot-demo.db TELEGRAM_ADMIN_IDS=555 LOG_LEVEL=silent npm run demo:bot
```

## Прод (Docker)

```bash
cp .env.example .env      # заполнить BOT_TOKEN, S3_*, OPENAI_API_KEY
docker compose up -d                    # сайт + радио
docker compose --profile bot up -d      # + Telegram-бот
```

Порты: сайт `3000`, Icecast `8000` (поток `/stream.mp3`, статус `/status-json.xsl`).
Пароли Icecast сменить в `radio/icecast.xml`.

## Деплой на Vercel (serverless-витрина)

Проект Vercel-совместим: `api/index.js` — serverless-вход сайта (Fastify через
`x-matched-path`), `api/bot.js` — webhook-режим бота, `vercel.json` — крон
гороскопа в 07:00 UTC. Демо-данные самосеются при холодном старте, аудио
лежит в `src/site/static/audio-demo/`.

```bash
vercel link && vercel --prod
# опционально, для бота-вебхука: BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET в проекте
# затем: https://api.telegram.org/bot<TOKEN>/setWebhook?url=<DEPLOY_URL>/api/bot&secret_token=<SECRET>
```

Ограничения serverless: SQLite живёт в `/tmp` (эфемерная, самосеется), для
прод-персистентности используй Docker/VPS-вариант или внешнюю БД (Turso/Neon);
long-polling бота и Icecast-стриминг остаются на долгоживущем хосте.

## CI/CD

- `.github/workflows/ci.yml` — `npm ci` + сиды + `node --test` на каждый push/PR.
- `.github/workflows/deploy.yml` — по push в `master`: SSH на сервер,
  `docker compose build` и рестарт сайта, радио и бота.
  Секреты: `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `DEPLOY_DIR`.

## Структура

```
├── src/
│   ├── config.js          # env-конфиг (встроенный .env loader)
│   ├── logger.js          # pino
│   ├── db.js              # node:sqlite, WAL, миграции
│   ├── ai.js              # gpt-4o-mini → JSON + zod; мок-генератор
│   ├── forecasts.js       # CRUD прогнозов
│   ├── s3.js              # @aws-sdk/client-s3 + локальный фолбэк
│   ├── radio.js           # Icecast status + демо-симулятор эфира
│   ├── i18n.js            # RU/EN словари, знаки зодиака
│   ├── seed.js            # демо-данные
│   ├── generate-horoscope.js  # CLI: сгенерировать гороскоп
│   ├── site/              # Fastify: страницы, API, /stream, /media
│   │   ├── views/         # EJS (partials + pages)
│   │   └── static/        # css/js/img
│   └── bot/               # grammY: клавиатуры, тексты, FSM, админка
├── radio/                 # icecast.xml, liquidsoap.liq, Dockerfile
├── docker/                # site.Dockerfile, bot.Dockerfile
├── scripts/gen-audio.mjs  # генератор демо-аудио (WAV без зависимостей)
├── tests/                 # node --test: i18n, ai, db, radio
├── docker-compose.yml
└── .github/workflows/     # ci.yml, deploy.yml
```

## API (для интеграций)

| Метод | Путь | Описание |
|---|---|---|
| GET | `/api/now` | сейчас в эфире (трек, шоу, слушатели, url потока) |
| GET | `/api/forecast` | гороскоп на сегодня (двуязычный JSON) |
| GET | `/api/schedule` | недельное расписание |
| POST | `/api/song-requests` | заявка песни (заголовок `X-API-Token`) |
| POST | `/api/cron/forecast` | форс-генерация гороскопа (крон) |
| GET | `/api/health` | статус: аптайм, S3/локальное хранилище |

## Тесты

```bash
npm test
```

Проверяются: паритет ключей RU/EN, детерминизм и zod-схема гороскопа,
миграции SQLite (WAL), жизненный цикл заявок, каскады внешних ключей,
симулятор эфира и фолбэки.

---

**Почему 441?** 44,1 кГц — частота дискретизации Audio CD, стандарт цифрового звука.
Дань уважения первому оцифрованному треку.

Лицензия: [MIT](LICENSE)

> 🚀 **Деплой на свой сервер:** пошаговая инструкция (VPS, Docker, домен/HTTPS, бот, музыка в эфир) — [DEPLOY.md](DEPLOY.md). Архив готового к заливу проекта: `freq441-v1.0.0.zip`.
